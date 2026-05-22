// src/middleware/rateLimiter.js
const rateLimit = require('express-rate-limit');

const isProd = process.env.NODE_ENV === 'production';

// Базовое окно — 15 минут (можно переопределить)
const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000');

// Глобальный лимит
exports.globalLimiter = rateLimit({
  windowMs,
  max: parseInt(process.env.RATE_LIMIT_MAX || '200'),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, slow down.' },
  },
});

// Лимит для auth endpoints (login, register, refresh)
exports.authLimiter = rateLimit({
  windowMs,
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || (isProd ? '20' : '50')),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many auth attempts, try again later.' },
  },
});

// Лимит для чувствительных endpoints (forgot-password, reset-password)
exports.sensitiveEndpointLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 час
  max: parseInt(process.env.SENSITIVE_RATE_LIMIT_MAX || (isProd ? '10' : '30')),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Слишком много попыток. Подождите немного и попробуйте снова.',
    },
  },
});
