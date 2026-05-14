// src/services/auth.service.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const prisma = require('../utils/prisma');
const { dispatchEmail } = require('./queue.service');
const { verificationEmailHtml, passwordResetEmailHtml } = require('./email.service');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

// ─── Token helpers ────────────────────────────────────────────────────────────

function signAccess(userId, tenantId, role) {
  return jwt.sign({ sub: userId, tenantId, role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function signRefresh(userId) {
  return jwt.sign({ sub: userId, type: 'refresh' }, JWT_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

// ─── Registration ─────────────────────────────────────────────────────────────

async function register({ tenantName, tenantSlug, email, password, firstName, lastName }) {
  // Check slug uniqueness
  const existingTenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
  if (existingTenant) throw { code: 'CONFLICT', message: 'Tenant slug already taken' };

  const passwordHash = await bcrypt.hash(password, 12);
  const verifyToken = uuidv4();
  const verifyExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

  const { tenant, user } = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: { name: tenantName, slug: tenantSlug },
    });
    const user = await tx.user.create({
      data: {
        tenantId: tenant.id,
        email,
        passwordHash,
        firstName,
        lastName,
        role: 'TENANT_ADMIN',
      },
    });
    await tx.authToken.create({
      data: {
        userId: user.id,
        type: 'EMAIL_VERIFY',
        token: verifyToken,
        expiresAt: verifyExpiry,
      },
    });
    return { tenant, user };
  });

  // Async email — API does not block on this
  await dispatchEmail('verify-email', {
    to: email,
    subject: 'Verify your LeanStock account',
    html: verificationEmailHtml(firstName, verifyToken),
  });

  return { tenantId: tenant.id, userId: user.id };
}

// ─── Email Verification ───────────────────────────────────────────────────────

async function verifyEmail(token) {
  const record = await prisma.authToken.findUnique({ where: { token } });
  if (!record || record.type !== 'EMAIL_VERIFY') throw { code: 'NOT_FOUND', message: 'Invalid token' };
  if (record.expiresAt < new Date()) throw { code: 'BAD_REQUEST', message: 'Token expired' };
  if (record.usedAt) throw { code: 'BAD_REQUEST', message: 'Token already used' };

  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { isVerified: true } }),
    prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);
}

// ─── Login ────────────────────────────────────────────────────────────────────

async function login({ email, password, tenantSlug }) {
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
  if (!tenant) throw { code: 'UNAUTHORIZED', message: 'Invalid credentials' };

  const user = await prisma.user.findUnique({ where: { tenantId_email: { tenantId: tenant.id, email } } });
  if (!user || !user.isActive) throw { code: 'UNAUTHORIZED', message: 'Invalid credentials' };
  if (!user.isVerified) throw { code: 'FORBIDDEN', message: 'Email not verified' };

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw { code: 'UNAUTHORIZED', message: 'Invalid credentials' };

  const refreshRaw = uuidv4();
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    prisma.authToken.create({
      data: {
        userId: user.id,
        type: 'REFRESH',
        token: refreshRaw,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  return {
    accessToken: signAccess(user.id, tenant.id, user.role),
    refreshToken: refreshRaw,
    user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, role: user.role },
  };
}

// ─── Refresh Token ────────────────────────────────────────────────────────────

async function refresh(rawToken) {
  const record = await prisma.authToken.findUnique({ where: { token: rawToken } });
  if (!record || record.type !== 'REFRESH') throw { code: 'UNAUTHORIZED', message: 'Invalid refresh token' };
  if (record.expiresAt < new Date()) throw { code: 'UNAUTHORIZED', message: 'Refresh token expired' };
  if (record.usedAt) {
    // Token reuse — revoke all refresh tokens (possible compromise)
    await prisma.authToken.deleteMany({ where: { userId: record.userId, type: 'REFRESH' } });
    throw { code: 'UNAUTHORIZED', message: 'Token reuse detected — please login again' };
  }

  const user = await prisma.user.findUnique({ where: { id: record.userId } });
  const newRaw = uuidv4();

  await prisma.$transaction([
    prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.authToken.create({
      data: {
        userId: user.id,
        type: 'REFRESH',
        token: newRaw,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  return {
    accessToken: signAccess(user.id, user.tenantId, user.role),
    refreshToken: newRaw,
  };
}

// ─── Logout ───────────────────────────────────────────────────────────────────

async function logout(rawToken) {
  await prisma.authToken.deleteMany({ where: { token: rawToken, type: 'REFRESH' } });
}

// ─── Password Reset ───────────────────────────────────────────────────────────

async function requestPasswordReset({ email, tenantSlug }) {
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
  if (!tenant) return; // Silent — don't reveal tenant existence
  const user = await prisma.user.findUnique({ where: { tenantId_email: { tenantId: tenant.id, email } } });
  if (!user) return; // Silent — don't reveal user existence

  const token = uuidv4();
  await prisma.authToken.create({
    data: {
      userId: user.id,
      type: 'PASSWORD_RESET',
      token,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1h
    },
  });

  await dispatchEmail('password-reset', {
    to: email,
    subject: 'LeanStock — Reset your password',
    html: passwordResetEmailHtml(user.firstName, token),
  });
}

async function resetPassword({ token, newPassword }) {
  const record = await prisma.authToken.findUnique({ where: { token } });
  if (!record || record.type !== 'PASSWORD_RESET') throw { code: 'NOT_FOUND', message: 'Invalid token' };
  if (record.expiresAt < new Date()) throw { code: 'BAD_REQUEST', message: 'Token expired' };
  if (record.usedAt) throw { code: 'BAD_REQUEST', message: 'Token already used' };

  const hash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash: hash } }),
    prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    // Revoke all refresh tokens after password reset
    prisma.authToken.deleteMany({ where: { userId: record.userId, type: 'REFRESH' } }),
  ]);
}

module.exports = { register, verifyEmail, login, refresh, logout, requestPasswordReset, resetPassword, verifyToken };