const express = require('express');
const firestoreService = require('../services/firestoreService');

const router = express.Router();

// GET /api/metrics/overview — System-wide stats
router.get('/overview', async (req, res, next) => {
  try {
    const [
      totalJobs,
      runningJobs,
      queuedJobs,
      completedJobs,
      failedJobs,
      deadJobs,
      totalQueues,
      totalWorkers,
      dlqCount,
    ] = await Promise.all([
      firestoreService.countWhere('jobs', []),
      firestoreService.countWhere('jobs', [['status', '==', 'running']]),
      firestoreService.countWhere('jobs', [['status', '==', 'queued']]),
      firestoreService.countWhere('jobs', [['status', '==', 'completed']]),
      firestoreService.countWhere('jobs', [['status', '==', 'failed']]),
      firestoreService.countWhere('jobs', [['status', '==', 'dead']]),
      firestoreService.countWhere('queues', [['status', '==', 'active']]),
      firestoreService.countWhere('workers', [['status', '!=', 'offline']]),
      firestoreService.countWhere('dlq', []),
    ]);

    const successRate = totalJobs > 0
      ? Math.round((completedJobs / totalJobs) * 100)
      : 0;

    res.json({
      success: true,
      data: {
        jobs: { total: totalJobs, running: runningJobs, queued: queuedJobs, completed: completedJobs, failed: failedJobs, dead: deadJobs },
        queues: { active: totalQueues },
        workers: { active: totalWorkers },
        dlq: { count: dlqCount },
        successRate,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/metrics/queues/:id — Per-queue metrics
router.get('/queues/:id', async (req, res, next) => {
  try {
    const queue = await firestoreService.get('queues', req.params.id);
    if (!queue) return res.status(404).json({ success: false, error: 'Queue not found' });

    const [queued, running, completed, failed, dead, dlq] = await Promise.all([
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'queued']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'running']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'completed']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'failed']]),
      firestoreService.countWhere('jobs', [['queueId', '==', req.params.id], ['status', '==', 'dead']]),
      firestoreService.countWhere('dlq', [['queueId', '==', req.params.id]]),
    ]);

    // Get recent executions for avg duration
    const recentExecutions = await firestoreService.list(
      'job_executions',
      [['queueId', '==', req.params.id], ['status', '==', 'completed']],
      { field: 'completedAt', direction: 'desc' },
      20
    );

    const avgDuration = recentExecutions.length > 0
      ? Math.round(recentExecutions.reduce((sum, e) => sum + (e.duration || 0), 0) / recentExecutions.length)
      : 0;

    res.json({
      success: true,
      data: {
        queue: queue.name,
        counts: { queued, running, completed, failed, dead, dlq },
        avgDurationMs: avgDuration,
        successRate: completed + failed > 0 ? Math.round((completed / (completed + failed)) * 100) : 0,
        stats: queue.stats,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
