// src/middleware/errorHandler.js
const logger = require('../utils/logger');

module.exports = function errorHandler(err, req, res, _next) {
  // Known business errors thrown as plain objects
  if (err.code && typeof err.message === 'string' && !err.stack) {
    const statusMap = {
      BAD_REQUEST: 400, UNAUTHORIZED: 401, FORBIDDEN: 403,
      NOT_FOUND: 404, CONFLICT: 409, UNPROCESSABLE: 422, INTERNAL: 500,
    };
    return res.status(statusMap[err.code] || 500).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
  }

  // Unexpected errors
  logger.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL', message: 'An unexpected error occurred' },
  });
};