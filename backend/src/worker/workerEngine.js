const { v4: uuidv4 } = require('uuid');
const os = require('os');
const firestoreService = require('../services/firestoreService');
const { getNextRetryAt } = require('../utils/retryStrategy');
const logger = require('../utils/logger');
const { getDb } = require('../config/firebase');

const POLL_INTERVAL = parseInt(process.env.WORKER_POLL_INTERVAL_MS) || 2000;
const HEARTBEAT_INTERVAL = parseInt(process.env.WORKER_HEARTBEAT_INTERVAL_MS) || 10000;
const STALE_THRESHOLD = parseInt(process.env.WORKER_STALE_THRESHOLD_MS) || 30000;

class WorkerEngine {
  constructor(io = null) {
    this.workerId = uuidv4();
    this.hostname = os.hostname();
    this.io = io;
    this.isRunning = false;
    this.activeJobs = new Map(); // jobId -> promise
    this.pollTimer = null;
    this.heartbeatTimer = null;
    this.concurrencyMap = {}; // queueId -> current running count
  }

  async start() {
    this.isRunning = true;
    logger.info(`[Worker ${this.workerId.slice(0, 8)}] Starting on ${this.hostname}`);

    // Register worker in Firestore
    await firestoreService.create('workers', {
      hostname: this.hostname,
      status: 'idle',
      currentJobIds: [],
      lastHeartbeatAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      metadata: { pid: process.pid, nodeVersion: process.version },
    }, this.workerId);

    this._startHeartbeat();
    this._poll();
  }

  async stop() {
    logger.info(`[Worker ${this.workerId.slice(0, 8)}] Graceful shutdown initiated...`);
    this.isRunning = false;

    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);

    // Wait for active jobs to complete
    if (this.activeJobs.size > 0) {
      logger.info(`[Worker] Waiting for ${this.activeJobs.size} active job(s) to finish...`);
      await Promise.allSettled([...this.activeJobs.values()]);
    }

    await firestoreService.update('workers', this.workerId, { status: 'offline' });
    logger.info(`[Worker ${this.workerId.slice(0, 8)}] Shutdown complete.`);
  }

  _startHeartbeat() {
    this.heartbeatTimer = setInterval(async () => {
      try {
        await firestoreService.update('workers', this.workerId, {
          lastHeartbeatAt: new Date().toISOString(),
          status: this.activeJobs.size > 0 ? 'busy' : 'idle',
          currentJobIds: [...this.activeJobs.keys()],
          activeJobCount: this.activeJobs.size,
        });
      } catch (err) {
        logger.error(`[Worker] Heartbeat failed: ${err.message}`);
      }
    }, HEARTBEAT_INTERVAL);
  }

  async _poll() {
    if (!this.isRunning) return;

    try {
      // Get all active queues
      const queues = await firestoreService.list('queues', [['status', '==', 'active']]);

      for (const queue of queues) {
        const currentCount = this.concurrencyMap[queue.id] || 0;
        const limit = queue.concurrencyLimit || 5;

        if (currentCount >= limit) continue;

        const slotsAvailable = limit - currentCount;

        for (let i = 0; i < slotsAvailable; i++) {
          const job = await firestoreService.claimJob(this.workerId, queue.id);
          if (!job) break;

          logger.info(`[Worker] Claimed job ${job.id} from queue ${queue.name}`);
          this._executeJob(job, queue);
        }
      }
    } catch (err) {
      logger.error(`[Worker] Poll error: ${err.message}`);
    }

    this.pollTimer = setTimeout(() => this._poll(), POLL_INTERVAL);
  }

  async _executeJob(job, queue) {
    const executionId = uuidv4();
    const startedAt = new Date().toISOString();

    this.activeJobs.set(job.id, Promise.resolve());
    this.concurrencyMap[queue.id] = (this.concurrencyMap[queue.id] || 0) + 1;

    // Emit real-time event
    if (this.io) {
      this.io.emit('job:status', { jobId: job.id, status: 'running', workerId: this.workerId });
    }

    try {
      // Update job status to running
      await firestoreService.update('jobs', job.id, {
        status: 'running',
        executionId,
        startedAt,
      });

      // Create execution record
      await firestoreService.create('job_executions', {
        jobId: job.id,
        queueId: queue.id,
        workerId: this.workerId,
        executionId,
        status: 'running',
        startedAt,
        attempt: (job.retryCount || 0) + 1,
      }, executionId);

      await firestoreService.addLog(job.id, executionId, 'info', `Job started by worker ${this.workerId.slice(0, 8)}`);

      // ─── Simulate Job Execution ─────────────────────────────────────
      const output = await this._simulateExecution(job, executionId);
      // ────────────────────────────────────────────────────────────────

      const completedAt = new Date().toISOString();
      const duration = Date.now() - new Date(startedAt).getTime();

      // Update job as completed
      await firestoreService.update('jobs', job.id, {
        status: 'completed',
        completedAt,
        duration,
        output,
      });

      await firestoreService.update('job_executions', executionId, {
        status: 'completed',
        completedAt,
        duration,
        output,
      });

      await firestoreService.addLog(job.id, executionId, 'info', `Job completed in ${duration}ms`);

      // Update queue stats
      await this._updateQueueStats(queue.id, 'completed');

      logger.info(`[Worker] Job ${job.id} completed in ${duration}ms`);

      if (this.io) {
        this.io.emit('job:status', { jobId: job.id, status: 'completed', duration });
      }

      // Handle cron jobs - reschedule
      if (job.type === 'cron' && job.cronExpr) {
        await this._rescheduleCronJob(job);
      }

    } catch (err) {
      await this._handleJobFailure(job, queue, executionId, startedAt, err);
    } finally {
      this.activeJobs.delete(job.id);
      this.concurrencyMap[queue.id] = Math.max(0, (this.concurrencyMap[queue.id] || 1) - 1);
    }
  }

  async _simulateExecution(job, executionId) {
    const payload = job.payload || {};
    const duration = payload.simulatedDurationMs || Math.floor(Math.random() * 3000) + 500;

    await firestoreService.addLog(job.id, executionId, 'debug',
      `Processing payload: ${JSON.stringify(payload).slice(0, 200)}`);

    // Simulate failure rate
    const failureRate = payload.failureRate || 0;
    if (Math.random() < failureRate) {
      throw new Error(payload.errorMessage || 'Simulated job failure');
    }

    // Simulate work
    await new Promise(resolve => setTimeout(resolve, duration));

    await firestoreService.addLog(job.id, executionId, 'info', 'Execution logic completed');

    return {
      message: 'Job executed successfully',
      processedAt: new Date().toISOString(),
      duration,
      payload,
    };
  }

  async _handleJobFailure(job, queue, executionId, startedAt, error) {
    const failedAt = new Date().toISOString();
    const duration = Date.now() - new Date(startedAt).getTime();
    const retryCount = (job.retryCount || 0) + 1;
    const retryPolicy = queue.retryPolicy || {};
    const maxRetries = retryPolicy.maxRetries ?? 3;

    logger.error(`[Worker] Job ${job.id} failed (attempt ${retryCount}): ${error.message}`);

    await firestoreService.update('job_executions', executionId, {
      status: 'failed',
      completedAt: failedAt,
      duration,
      error: error.message,
    });

    await firestoreService.addLog(job.id, executionId, 'error', `Job failed: ${error.message}`);

    // Save retry history
    await firestoreService.create('retry_history', {
      jobId: job.id,
      attempt: retryCount,
      error: error.message,
      failedAt,
      strategy: retryPolicy.strategy || 'exponential',
    });

    if (retryCount <= maxRetries) {
      const nextRunAt = getNextRetryAt(
        retryPolicy.strategy || 'exponential',
        retryCount,
        retryPolicy.baseDelayMs || 5000,
        retryPolicy.maxDelayMs || 300000
      );

      await firestoreService.update('jobs', job.id, {
        status: 'queued',
        retryCount,
        runAt: nextRunAt,
        workerId: null,
        lastError: error.message,
      });

      await firestoreService.addLog(job.id, executionId, 'warn',
        `Scheduled retry ${retryCount}/${maxRetries} at ${nextRunAt}`);

      await this._updateQueueStats(queue.id, 'retried');

      if (this.io) {
        this.io.emit('job:status', { jobId: job.id, status: 'queued', retryCount });
      }
    } else {
      // Move to Dead Letter Queue
      await firestoreService.update('jobs', job.id, {
        status: 'dead',
        retryCount,
        lastError: error.message,
        deadAt: failedAt,
      });

      await firestoreService.create('dlq', {
        originalJobId: job.id,
        queueId: job.queueId,
        projectId: job.projectId,
        payload: job.payload,
        failureReason: error.message,
        failedAt,
        retryCount,
      });

      await firestoreService.addLog(job.id, executionId, 'error',
        `Max retries (${maxRetries}) exhausted. Moved to DLQ.`);

      await this._updateQueueStats(queue.id, 'dead');

      if (this.io) {
        this.io.emit('job:status', { jobId: job.id, status: 'dead' });
      }

      logger.warn(`[Worker] Job ${job.id} moved to DLQ after ${maxRetries} retries`);
    }
  }

  async _updateQueueStats(queueId, event) {
    const db = getDb();
    const ref = db.collection('queues').doc(queueId);
    const fieldMap = {
      completed: 'stats.completedCount',
      retried: 'stats.retriedCount',
      dead: 'stats.deadCount',
    };
    const field = fieldMap[event];
    if (field) {
      const { FieldValue } = require('firebase-admin/firestore');
      await ref.update({ [field]: FieldValue.increment(1) });
    }

  }

  async _rescheduleCronJob(job) {
    try {
      const { parseCronExpression } = require('../scheduler/cronParser');
      const nextRun = parseCronExpression(job.cronExpr);

      await firestoreService.update('jobs', job.id, {
        status: 'queued',
        retryCount: 0,
        runAt: nextRun,
        workerId: null,
        completedAt: null,
        startedAt: null,
      });

      logger.info(`[Worker] Cron job ${job.id} rescheduled for ${nextRun}`);
    } catch (err) {
      logger.error(`[Worker] Failed to reschedule cron job: ${err.message}`);
    }
  }
}

module.exports = WorkerEngine;
