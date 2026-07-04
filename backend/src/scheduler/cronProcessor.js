const cron = require('node-cron');
const firestoreService = require('../services/firestoreService');
const logger = require('../utils/logger');

/**
 * Parse a cron expression and return the next run ISO timestamp
 * Uses a simple next-tick approach (adds one interval based on pattern)
 */
function parseCronExpression(cronExpr) {
  // Use node-cron to validate, then calculate next run
  if (!cron.validate(cronExpr)) {
    throw new Error(`Invalid cron expression: ${cronExpr}`);
  }

  // Simple next-run calculation for common patterns
  // For production, use a library like 'cron-parser'
  const now = new Date();
  const parts = cronExpr.split(' ');

  // Return 1 minute from now as default (actual scheduling handled by node-cron)
  return new Date(now.getTime() + 60000).toISOString();
}

/**
 * Cron Processor - manages recurring scheduled jobs
 */
class CronProcessor {
  constructor(io = null) {
    this.io = io;
    this.activeTasks = new Map();
    this.isRunning = false;
  }

  async start() {
    this.isRunning = true;
    logger.info('[Scheduler] Cron processor started');
    await this._loadScheduledJobs();
  }

  async stop() {
    this.isRunning = false;
    for (const [id, task] of this.activeTasks) {
      task.stop();
      logger.info(`[Scheduler] Stopped cron task ${id}`);
    }
    this.activeTasks.clear();
    logger.info('[Scheduler] Cron processor stopped');
  }

  async _loadScheduledJobs() {
    try {
      const scheduledJobs = await firestoreService.list(
        'scheduled_jobs',
        [['enabled', '==', true]],
        { field: 'createdAt', direction: 'asc' }
      );

      for (const sj of scheduledJobs) {
        await this.scheduleJob(sj);
      }

      logger.info(`[Scheduler] Loaded ${scheduledJobs.length} scheduled job(s)`);
    } catch (err) {
      logger.error(`[Scheduler] Failed to load scheduled jobs: ${err.message}`);
    }
  }

  async scheduleJob(scheduledJobConfig) {
    const { id, jobId, cronExpr, enabled } = scheduledJobConfig;

    if (!enabled || !cron.validate(cronExpr)) {
      logger.warn(`[Scheduler] Skipping invalid/disabled scheduled job ${id}`);
      return;
    }

    if (this.activeTasks.has(id)) {
      this.activeTasks.get(id).stop();
    }

    const task = cron.schedule(cronExpr, async () => {
      logger.info(`[Scheduler] Triggering cron job ${jobId}`);

      try {
        const sourceJob = await firestoreService.get('jobs', jobId);
        if (!sourceJob) return;

        // Update next run time
        const nextRunAt = new Date(Date.now() + 60000).toISOString();
        await firestoreService.update('scheduled_jobs', id, {
          lastRunAt: new Date().toISOString(),
          nextRunAt,
        });

        // Update job to queued state
        await firestoreService.update('jobs', jobId, {
          status: 'queued',
          runAt: new Date().toISOString(),
          retryCount: 0,
          workerId: null,
          completedAt: null,
          startedAt: null,
        });

        if (this.io) {
          this.io.emit('job:scheduled', { jobId, scheduledJobId: id });
        }
      } catch (err) {
        logger.error(`[Scheduler] Failed to trigger job ${jobId}: ${err.message}`);
      }
    });

    this.activeTasks.set(id, task);
    logger.info(`[Scheduler] Scheduled job ${id} with cron: ${cronExpr}`);
  }

  unscheduleJob(scheduledJobId) {
    if (this.activeTasks.has(scheduledJobId)) {
      this.activeTasks.get(scheduledJobId).stop();
      this.activeTasks.delete(scheduledJobId);
      logger.info(`[Scheduler] Unscheduled job ${scheduledJobId}`);
    }
  }
}

module.exports = { CronProcessor, parseCronExpression };
