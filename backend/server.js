require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server: SocketIOServer } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const { initializeFirebase } = require('./src/config/firebase');
const logger = require('./src/utils/logger');
const { authMiddleware } = require('./src/middleware/auth');
const { errorHandler, notFound } = require('./src/middleware/errorHandler');
const WorkerEngine = require('./src/worker/workerEngine');
const { CronProcessor } = require('./src/scheduler/cronProcessor');

// Ensure logs dir exists
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

// ─── Initialize Firebase ─────────────────────────────────────────────────────
initializeFirebase();
logger.info('Firebase initialized');

// ─── Express App ─────────────────────────────────────────────────────────────
const app = express();
const httpServer = http.createServer(app);

// ─── Socket.IO ───────────────────────────────────────────────────────────────
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  logger.info(`[Socket] Client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    logger.info(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined', { stream: { write: (msg) => logger.http(msg.trim()) } }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 500,
  message: { success: false, error: 'Too many requests' },
});
app.use('/api/', limiter);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
const authRoutes = require('./src/routes/auth');
const projectRoutes = require('./src/routes/projects');
const queueRoutes = require('./src/routes/queues');
const jobRoutes = require('./src/routes/jobs');
const workerRoutes = require('./src/routes/workers');
const dlqRoutes = require('./src/routes/dlq');
const metricsRoutes = require('./src/routes/metrics');

app.use('/api/auth', authMiddleware, authRoutes);
app.use('/api/projects', authMiddleware, projectRoutes);
app.use('/api/queues', authMiddleware, queueRoutes);
app.use('/api/queues', authMiddleware, jobRoutes);
app.use('/api/jobs', authMiddleware, jobRoutes);
app.use('/api/workers', authMiddleware, workerRoutes);
app.use('/api/dlq', authMiddleware, dlqRoutes);
app.use('/api/metrics', authMiddleware, metricsRoutes);

// ─── Error Handling ───────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Worker Engine & Cron Processor ──────────────────────────────────────────
const worker = new WorkerEngine(io);
const cronProcessor = new CronProcessor(io);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, async () => {
  logger.info(`🚀 Server running on http://localhost:${PORT}`);
  logger.info(`🔌 WebSocket ready`);

  // Start worker and scheduler
  await worker.start();
  await cronProcessor.start();
});

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
async function shutdown(signal) {
  logger.info(`${signal} received. Shutting down gracefully...`);
  await worker.stop();
  await cronProcessor.stop();
  httpServer.close(() => {
    logger.info('HTTP server closed.');
    process.exit(0);
  });
  // Force exit after 10s
  setTimeout(() => { logger.error('Forced shutdown'); process.exit(1); }, 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => logger.error(`Unhandled rejection: ${reason}`));
process.on('uncaughtException', (err) => { logger.error(`Uncaught exception: ${err.message}`); process.exit(1); });

module.exports = { app, io };
