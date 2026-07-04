const express = require('express');
const firestoreService = require('../services/firestoreService');

const router = express.Router();

// GET /api/workers — List all workers
router.get('/', async (req, res, next) => {
  try {
    const workers = await firestoreService.list(
      'workers',
      [],
      { field: 'startedAt', direction: 'desc' },
      100
    );

    // Mark stale workers (no heartbeat in 30s)
    const staleThreshold = parseInt(process.env.WORKER_STALE_THRESHOLD_MS) || 30000;
    const now = Date.now();
    const enriched = workers.map(w => ({
      ...w,
      isStale: w.lastHeartbeatAt
        ? now - new Date(w.lastHeartbeatAt).getTime() > staleThreshold
        : true,
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/workers/:id — Worker details
router.get('/:id', async (req, res, next) => {
  try {
    const worker = await firestoreService.get('workers', req.params.id);
    if (!worker) return res.status(404).json({ success: false, error: 'Worker not found' });
    res.json({ success: true, data: worker });
  } catch (err) {
    next(err);
  }
});

// POST /api/workers/:id/heartbeat — Worker heartbeat
router.post('/:id/heartbeat', async (req, res, next) => {
  try {
    const { status, currentJobIds, activeJobCount } = req.body;
    await firestoreService.update('workers', req.params.id, {
      lastHeartbeatAt: new Date().toISOString(),
      status: status || 'idle',
      currentJobIds: currentJobIds || [],
      activeJobCount: activeJobCount || 0,
    });
    res.json({ success: true, message: 'Heartbeat received' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
