const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/errorHandler');
const { getAuth } = require('../config/firebase');
const firestoreService = require('../services/firestoreService');
const logger = require('../utils/logger');

const router = express.Router();

// POST /api/auth/register
router.post('/register',
  [
    body('email').isEmail().withMessage('Valid email required'),
    body('displayName').trim().notEmpty().withMessage('Display name required'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { email, displayName, uid } = req.body;

      // Create or update user profile in Firestore
      const userDoc = await firestoreService.create('users', {
        uid,
        email,
        displayName,
        role: 'owner',
        createdAt: new Date().toISOString(),
      }, uid);

      logger.info(`New user registered: ${email}`);
      res.status(201).json({ success: true, data: userDoc });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/auth/me
router.get('/me', async (req, res, next) => {
  try {
    // req.user set by authMiddleware
    const user = await firestoreService.get('users', req.user.uid);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile
router.put('/profile',
  [body('displayName').optional().trim().notEmpty(), validate],
  async (req, res, next) => {
    try {
      const updated = await firestoreService.update('users', req.user.uid, req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
