// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const authService = require('../services/auth.service');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authLimiter, sensitiveEndpointLimiter } = require('../middleware/rateLimiter');
const v = require('../validators');
const { ok, created, error } = require('../utils/response');

/**
 * @route  POST /api/auth/register
 * @desc   Register new tenant + admin user; sends verification email
 */
router.post('/register', authLimiter, validate(v.registerSchema), async (req, res, next) => {
  try {
    const result = await authService.register(req.body);
    return created(res, { message: 'Registration successful. Check your email to verify your account.', ...result });
  } catch (err) { next(err); }
});

/**
 * @route  GET /api/auth/verify-email
 * @desc   Verify email via token from email link
 */
router.get('/verify-email', async (req, res, next) => {
  try {
    const { token } = req.query;
    if (!token) return error(res, 'BAD_REQUEST', 'Token required');
    await authService.verifyEmail(token);
    return ok(res, { message: 'Email verified successfully. You may now log in.' });
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/auth/login
 * @desc   Login and receive access + refresh tokens
 */
router.post('/login', authLimiter, validate(v.loginSchema), async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/auth/refresh
 * @desc   Rotate refresh token and get new access token
 */
router.post('/refresh', authLimiter, validate(v.refreshSchema), async (req, res, next) => {
  try {
    const result = await authService.refresh(req.body.refreshToken);
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/auth/logout
 * @desc   Invalidate refresh token
 */
router.post('/logout', authenticate, validate(v.refreshSchema), async (req, res, next) => {
  try {
    await authService.logout(req.body.refreshToken);
    return ok(res, { message: 'Logged out successfully' });
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/auth/forgot-password
 * @desc   Request password reset email
 */
router.post('/forgot-password', sensitiveEndpointLimiter, validate(v.forgotPasswordSchema), async (req, res, next) => {
  try {
    await authService.requestPasswordReset(req.body);
    // Always return 200 to prevent email enumeration
    return ok(res, { message: 'If that account exists, a reset email has been sent.' });
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/auth/reset-password
 * @desc   Reset password using token from email
 */
router.post('/reset-password', sensitiveEndpointLimiter, validate(v.resetPasswordSchema), async (req, res, next) => {
  try {
    await authService.resetPassword(req.body);
    return ok(res, { message: 'Password reset successfully. Please log in.' });
  } catch (err) { next(err); }
});

/**
 * @route  GET /api/auth/me
 * @desc   Get current authenticated user profile
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const prisma = require('../utils/prisma');
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, firstName: true, lastName: true, role: true, isVerified: true, lastLoginAt: true, tenantId: true },
    });
    if (!user) return error(res, 'NOT_FOUND', 'User not found');
    return ok(res, user);
  } catch (err) { next(err); }
});

module.exports = router;