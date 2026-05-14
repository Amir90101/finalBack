// src/middleware/auth.js
const jwt = require('jsonwebtoken');
const { error } = require('../utils/response');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

// Role hierarchy — higher index = more permissions
const ROLE_LEVELS = {
  STAFF: 0,
  MANAGER: 1,
  TENANT_ADMIN: 2,
  SUPER_ADMIN: 3,
};

/**
 * authenticate — validates Bearer JWT, attaches req.user
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return error(res, 'UNAUTHORIZED', 'Missing or malformed Authorization header');
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { id: payload.sub, tenantId: payload.tenantId, role: payload.role };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return error(res, 'UNAUTHORIZED', 'Token expired');
    return error(res, 'UNAUTHORIZED', 'Invalid token');
  }
}

/**
 * authorize(...roles) — RBAC: accepts any of the listed roles (or higher)
 * Usage: router.get('/admin', authenticate, authorize('TENANT_ADMIN'), handler)
 */
function authorize(...roles) {
  const minLevel = Math.min(...roles.map((r) => ROLE_LEVELS[r] ?? 99));
  return (req, res, next) => {
    const userLevel = ROLE_LEVELS[req.user?.role] ?? -1;
    if (userLevel < minLevel) {
      return error(res, 'FORBIDDEN', 'Insufficient permissions');
    }
    next();
  };
}

/**
 * sameTenant — ensures req.params.tenantId (or body) matches the JWT tenant
 * Prevents cross-tenant data access.
 */
function sameTenant(req, res, next) {
  // All resources are implicitly scoped to req.user.tenantId in queries.
  // This middleware is an extra safety check for explicit tenant param routes.
  const paramTenant = req.params.tenantId || req.body?.tenantId;
  if (paramTenant && paramTenant !== req.user.tenantId && req.user.role !== 'SUPER_ADMIN') {
    return error(res, 'FORBIDDEN', 'Cross-tenant access denied');
  }
  next();
}

module.exports = { authenticate, authorize, sameTenant };