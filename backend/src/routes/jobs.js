const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/errorHandler');
const firestoreService = require('../services/firestoreService');
const { getNextRetryAt } = require('../utils/retryStrategy');
const cron = require('node-cron');

const router = express.Router();

const JOB_TYPES = ['immediate', 'delayed', 'scheduled', 'cron', 'batch'];

// GET /api/queues/:queueId/jobs — List jobs with filtering & pagination
router.get('/queues/:queueId/jobs', async (req, res, next) => {
  try {
    const { status, type, limit = 50, page = 1 } = req.query;
    const filters = [['queueId', '==', req.params.queueId]];

    if (status) filters.push(['status', '==', status]);
    if (type) filters.push(['type', '==', type]);

    const jobs = await firestoreService.list(
      'jobs',
      filters,
      { field: 'createdAt', direction: 'desc' },
      parseInt(limit)
    );

    res.json({ success: true, data: jobs, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    next(err);
  }
});

// POST /api/queues/:queueId/jobs — Create a job
router.post('/queues/:queueId/jobs',
  [
    body('type').isIn(JOB_TYPES).withMessage(`type must be one of: ${JOB_TYPES.join(', ')}`),
    body('payload').optional().isObject(),
    body('priority').optional().isInt({ min: 1, max: 10 }),
    body('runAt').optional().isISO8601(),
    body('cronExpr').optional().custom((val) => {
      if (val && !cron.validate(val)) throw new Error('Invalid cron expression');
      return true;
    }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { type, payload, priority, runAt, cronExpr, batchItems, name } = req.body;
      const queue = await firestoreService.get('queues', req.params.queueId);
      if (!queue) return res.status(404).json({ success: false, error: 'Queue not found' });
      if (queue.status === 'paused') {
        return res.status(400).json({ success: false, error: 'Queue is paused. Resume it first.' });
      }

      const now = new Date().toISOString();
      let jobRunAt = now;
      let jobStatus = 'queued';

      if (type === 'delayed' || type === 'scheduled') {
        jobRunAt = runAt || now;
        jobStatus = new Date(jobRunAt) > new Date() ? 'scheduled' : 'queued';
      }

      if (type === 'cron') {
        if (!cronExpr) return res.status(400).json({ success: false, error: 'cronExpr required for cron jobs' });
        jobStatus = 'scheduled';
        jobRunAt = new Date().toISOString(); // will be managed by scheduler
      }

      if (type === 'batch') {
        // Create multiple jobs
        if (!batchItems || !Array.isArray(batchItems)) {
          return res.status(400).json({ success: false, error: 'batchItems array required for batch jobs' });
        }
        const batchId = require('uuid').v4();
        const batchJobs = await Promise.all(
          batchItems.map(item =>
            firestoreService.create('jobs', {
              name: name || 'batch-job',
              type: 'immediate',
              queueId: req.params.queueId,
              projectId: queue.projectId,
              payload: item,
              priority: priority || queue.priority || 5,
              status: 'queued',
              runAt: now,
              batchId,
              retryCount: 0,
              createdBy: req.user?.uid || 'system',
            })
          )
        );
        return res.status(201).json({ success: true, data: batchJobs, batchId });
      }

      const job = await firestoreService.create('jobs', {
        name: name || type + '-job',
        type,
        queueId: req.params.queueId,
        projectId: queue.projectId,
        payload: payload || {},
        priority: priority || queue.priority || 5,
        status: jobStatus,
        runAt: jobRunAt,
        cronExpr: cronExpr || null,
        retryCount: 0,
        createdBy: req.user?.uid || 'system',
      });

      // If cron, register in scheduled_jobs collection
      if (type === 'cron' && cronExpr) {
        await firestoreService.create('scheduled_jobs', {
          jobId: job.id,
          cronExpr,
          enabled: true,
          nextRunAt: jobRunAt,
          lastRunAt: null,
          queueId: req.params.queueId,
        });
      }

      // Update queue enqueued count
      const { FieldValue } = require('firebase-admin/firestore');
      await require('../config/firebase').getDb()

        .collection('queues').doc(req.params.queueId)
        .update({ 'stats.enqueuedCount': FieldValue.increment(1) });

      res.status(201).json({ success: true, data: job });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/jobs/:id — Job details
router.get('/:id', async (req, res, next) => {
  try {
    const job = await firestoreService.get('jobs', req.params.id);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found' });
    res.json({ success: true, data: job });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/jobs/:id — Cancel/Delete job
router.delete('/:id', async (req, res, next) => {
  try {
    const job = await firestoreService.get('jobs', req.params.id);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found' });
    if (job.status === 'running') {
      return res.status(409).json({ success: false, error: 'Cannot cancel a running job' });
    }
    await firestoreService.update('jobs', req.params.id, { status: 'cancelled' });
    res.json({ success: true, message: 'Job cancelled' });
  } catch (err) {
    next(err);
  }
});

// POST /api/jobs/:id/retry — Manually retry a job
router.post('/:id/retry', async (req, res, next) => {
  try {
    const job = await firestoreService.get('jobs', req.params.id);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found' });

    await firestoreService.update('jobs', req.params.id, {
      status: 'queued',
      retryCount: 0,
      runAt: new Date().toISOString(),
      workerId: null,
      lastError: null,
      deadAt: null,
    });

    res.json({ success: true, message: 'Job re-queued for retry' });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id/logs — Execution logs
router.get('/:id/logs', async (req, res, next) => {
  try {
    const { limit = 200 } = req.query;
    const logs = await firestoreService.getJobLogs(req.params.id, parseInt(limit));
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id/executions — Execution history
router.get('/:id/executions', async (req, res, next) => {
  try {
    const executions = await firestoreService.list(
      'job_executions',
      [['jobId', '==', req.params.id]],
      { field: 'startedAt', direction: 'desc' },
      50
    );
    res.json({ success: true, data: executions });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id/retry-history
router.get('/:id/retry-history', async (req, res, next) => {
  try {
    const history = await firestoreService.list(
      'retry_history',
      [['jobId', '==', req.params.id]],
      { field: 'failedAt', direction: 'asc' }
    );
    res.json({ success: true, data: history });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
