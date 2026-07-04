const express = require('express');
const { body, param, query } = require('express-validator');
const { validate } = require('../middleware/errorHandler');
const firestoreService = require('../services/firestoreService');

const router = express.Router();

// GET /api/projects — List user's projects
router.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const projects = await firestoreService.list(
      'projects',
      [['ownerId', '==', req.user.uid]],
      { field: 'createdAt', direction: 'desc' },
      parseInt(limit)
    );
    res.json({ success: true, data: projects, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects — Create project
router.post('/',
  [
    body('name').trim().notEmpty().withMessage('Project name required'),
    body('description').optional().trim(),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { name, description } = req.body;
      const project = await firestoreService.create('projects', {
        name,
        description: description || '',
        ownerId: req.user.uid,
        members: [req.user.uid],
      });
      res.status(201).json({ success: true, data: project });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/projects/:id
router.get('/:id', async (req, res, next) => {
  try {
    const project = await firestoreService.get('projects', req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
    if (project.ownerId !== req.user.uid && !project.members?.includes(req.user.uid)) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
});

// PUT /api/projects/:id
router.put('/:id',
  [body('name').optional().trim().notEmpty(), validate],
  async (req, res, next) => {
    try {
      const project = await firestoreService.get('projects', req.params.id);
      if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
      if (project.ownerId !== req.user.uid) return res.status(403).json({ success: false, error: 'Access denied' });

      const updated = await firestoreService.update('projects', req.params.id, req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/projects/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const project = await firestoreService.get('projects', req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
    if (project.ownerId !== req.user.uid) return res.status(403).json({ success: false, error: 'Access denied' });

    await firestoreService.delete('projects', req.params.id);
    res.json({ success: true, message: 'Project deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:id/queues — List queues for a project
router.get('/:id/queues', async (req, res, next) => {
  try {
    const queues = await firestoreService.list(
      'queues',
      [['projectId', '==', req.params.id]],
      { field: 'createdAt', direction: 'asc' }
    );
    res.json({ success: true, data: queues });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:id/queues — Create queue under a project
router.post('/:id/queues',
  [
    body('name').trim().notEmpty().withMessage('Queue name required'),
    body('priority').optional().isInt({ min: 1, max: 10 }),
    body('concurrencyLimit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const project = await firestoreService.get('projects', req.params.id);
      if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
      if (project.ownerId !== req.user.uid && !project.members?.includes(req.user.uid)) {
        return res.status(403).json({ success: false, error: 'Access denied' });
      }

      const { name, description, priority, concurrencyLimit, retryPolicy } = req.body;
      const { DEFAULT_RETRY_POLICY } = require('../utils/retryStrategy');

      const queue = await firestoreService.create('queues', {
        name,
        description: description || '',
        projectId: req.params.id,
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


module.exports = router;
