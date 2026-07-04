const express = require('express');
const firestoreService = require('../services/firestoreService');

const router = express.Router();

// GET /api/dlq — List DLQ entries
router.get('/', async (req, res, next) => {
  try {
    const { queueId, limit = 50 } = req.query;
    const filters = [];
    if (queueId) filters.push(['queueId', '==', queueId]);

    const entries = await firestoreService.list(
      'dlq',
      filters,
      { field: 'failedAt', direction: 'desc' },
      parseInt(limit)
    );
    res.json({ success: true, data: entries });
  } catch (err) {
    next(err);
  }
});

// POST /api/dlq/:id/requeue — Move back to queue
router.post('/:id/requeue', async (req, res, next) => {
  try {
    const dlqEntry = await firestoreService.get('dlq', req.params.id);
    if (!dlqEntry) return res.status(404).json({ success: false, error: 'DLQ entry not found' });

    // Re-queue the original job
    await firestoreService.update('jobs', dlqEntry.originalJobId, {
      status: 'queued',
      retryCount: 0,
      runAt: new Date().toISOString(),
      workerId: null,
      lastError: null,
      deadAt: null,
    });

    // Remove from DLQ
    await firestoreService.delete('dlq', req.params.id);

    res.json({ success: true, message: 'Job re-queued from DLQ' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/dlq/:id — Discard permanently
router.delete('/:id', async (req, res, next) => {
  try {
    await firestoreService.delete('dlq', req.params.id);
    res.json({ success: true, message: 'DLQ entry discarded' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
