const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/errorHandler');
const firestoreService = require('../services/firestoreService');
const { DEFAULT_RETRY_POLICY } = require('../utils/retryStrategy');

const router = express.Router();

// POST /api/projects/:projectId/queues — Create queue
router.post('/projects/:projectId/queues',
  [
    body('name').trim().notEmpty().withMessage('Queue name required'),
    body('priority').optional().isInt({ min: 1, max: 10 }),
    body('concurrencyLimit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { name, description, priority, concurrencyLimit, retryPolicy } = req.body;
      const queue = await firestoreService.create('queues', {
        name,
        description: description || '',
        projectId: req.params.projectId,
        priority: priority || 5,
        concurrencyLimit: concurrencyLimit || 5,
        retryPolicy: retryPolicy || DEFAULT_RETRY_POLICY,
        status: 'active',
        stats: {
          enqueuedCount: 0,
          completedCount: 0,
          failedCount: 0,
          retriedCount: 0,
          deadCount: 0,
        },
      });
      res.status(201).json({ success: true, data: queue });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/queues/:id — Queue details
router.get('/:id', async (req, res, next) => {
  try {
    const queue = await firestoreService.get('queues', req.params.id);
    if (!queue) return res.status(404).json({ success: false, error: 'Queue not found' });

    // Compute live job counts
    const [queued, running, completed, failed, dead] = await Promise.all([
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'queued']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'running']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'completed']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'failed']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'dead']]),
    ]);

    res.json({
      success: true,
      data: {
        ...queue,
        liveCounts: { queued, running, completed, failed, dead },
      },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/queues/:id — Update queue config
router.put('/:id',
  [
    body('name').optional().trim().notEmpty(),
    body('priority').optional().isInt({ min: 1, max: 10 }),
    body('concurrencyLimit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const queue = await firestoreService.get('queues', req.params.id);
      if (!queue) return res.status(404).json({ success: false, error: 'Queue not found' });
      const updated = await firestoreService.update('queues', req.params.id, req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/queues/:id/pause
router.post('/:id/pause', async (req, res, next) => {
  try {
    await firestoreService.update('queues', req.params.id, { status: 'paused' });
    res.json({ success: true, message: 'Queue paused' });
  } catch (err) {
    next(err);
  }
});

// POST /api/queues/:id/resume
router.post('/:id/resume', async (req, res, next) => {
  try {
    await firestoreService.update('queues', req.params.id, { status: 'active' });
    res.json({ success: true, message: 'Queue resumed' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/queues/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await firestoreService.delete('queues', req.params.id);
    res.json({ success: true, message: 'Queue deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
