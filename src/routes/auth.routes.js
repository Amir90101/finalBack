// src/routes/auth.routes.js

const express = require('express');

const router = express.Router();

const prisma = require('../utils/prisma');

const authService = require('../services/auth.service');

const { validate } = require('../middleware/validate');

const {
  authenticate,
} = require('../middleware/auth');

const {
  authLimiter,
  sensitiveEndpointLimiter,
} = require('../middleware/rateLimiter');

const v = require('../validators');

const {
  ok,
  created,
  error,
} = require('../utils/response');

/**
 * REGISTER
 * Creates tenant + admin user
 * Sends verification email
 */
router.post(
  '/register',

  authLimiter,

  validate(v.registerSchema),

  async (req, res, next) => {
    try {
      const { organizationPassword } = req.body;
      if (organizationPassword !== undefined && organizationPassword !== 'admin1234') {
        return error(res, 'UNAUTHORIZED', 'Invalid organization password');
      }

      const result = await authService.register(req.body);

      return created(res, {
        message: 'Registration successful. Please verify your email.',
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * REGISTER USER
 * Joins an existing tenant as a regular user
 * Sends verification email
 */
router.post(
  '/register-user',

  authLimiter,

  validate(v.registerUserSchema),

  async (req, res, next) => {
    try {
      const result = await authService.registerUser(req.body);

      return created(res, {
        message: 'Registration successful. Please verify your email.',
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * VERIFY EMAIL
 */
router.get(
  '/verify-email',

  async (req, res, next) => {
    try {
      const { token } = req.query;

      if (!token) {
        return error(
          res,
          'BAD_REQUEST',
          'Verification token required'
        );
      }

      await authService.verifyEmail(token);

      return ok(res, {
        message:
          'Email verified successfully. You can now log in.',
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * LOGIN
 */
router.post(
  '/login',

  authLimiter,

  validate(v.loginSchema),

  async (req, res, next) => {
    try {
      const result =
        await authService.login(req.body);

      return ok(res, result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * REFRESH TOKEN
 */
router.post(
  '/refresh',

  authLimiter,

  validate(v.refreshSchema),

  async (req, res, next) => {
    try {
      const result =
        await authService.refresh(
          req.body.refreshToken
        );

      return ok(res, result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * LOGOUT
 */
router.post(
  '/logout',

  authenticate,

  validate(v.refreshSchema),

  async (req, res, next) => {
    try {
      await authService.logout(
        req.body.refreshToken
      );

      return ok(res, {
        message: 'Logged out successfully',
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * FORGOT PASSWORD
 */
router.post(
  '/forgot-password',

  sensitiveEndpointLimiter,

  validate(v.forgotPasswordSchema),

  async (req, res, next) => {
    try {
      await authService.requestPasswordReset(
        req.body
      );

      return ok(res, {
        message:
          'If the account exists, a reset email has been sent.',
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * RESET PASSWORD
 */
router.get(
  '/reset-password',
  async (req, res, next) => {
    try {
      const { token } = req.query;

      if (!token) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'BAD_REQUEST',
            message: 'Token required',
          },
        });
      }

      // Редирект на фронтенд-страницу смены пароля
      const frontendUrl =
        (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

      return res.redirect(`${frontendUrl}/reset-password?token=${token}`);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',

  sensitiveEndpointLimiter,

  validate(v.resetPasswordSchema),

  async (req, res, next) => {
    try {
      await authService.resetPassword(
        req.body
      );

      return ok(res, {
        message:
          'Password reset successfully.',
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * CURRENT USER
 */
router.get(
  '/me',

  authenticate,

  async (req, res, next) => {
    try {
      const user =
        await prisma.user.findUnique({
          where: {
            id: req.user.id,
          },

          select: {
            id: true,
            tenantId: true,

            email: true,

            firstName: true,
            lastName: true,

            role: true,

            isVerified: true,
            isActive: true,

            lastLoginAt: true,

            createdAt: true,
          },
        });

      if (!user) {
        return error(
          res,
          'NOT_FOUND',
          'User not found'
        );
      }

      return ok(res, user);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;