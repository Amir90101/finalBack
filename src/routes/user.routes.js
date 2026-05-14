// src/routes/user.routes.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { inviteUserSchema, updateUserSchema } = require('../validators');
const { ok, created, paginated, error } = require('../utils/response');
const { dispatchEmail } = require('../services/queue.service');
const prisma = require('../utils/prisma');

router.use(authenticate, authorize('TENANT_ADMIN'));

/**
 * @route  GET /api/users
 * @desc   List all users in tenant
 */
router.get('/', async (req, res, next) => {
  try {
    const { page = '1', pageSize = '20' } = req.query;
    const where = { tenantId: req.user.tenantId };
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({ where, select: { id: true, email: true, firstName: true, lastName: true, role: true, isActive: true, isVerified: true, lastLoginAt: true }, skip: (parseInt(page) - 1) * parseInt(pageSize), take: parseInt(pageSize) }),
      prisma.user.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/users/invite
 * @desc   Invite a new user to the tenant (sends verification email)
 */
router.post('/invite', validate(inviteUserSchema), async (req, res, next) => {
  try {
    const { email, firstName, lastName, role } = req.body;
    const existing = await prisma.user.findUnique({ where: { tenantId_email: { tenantId: req.user.tenantId, email } } });
    if (existing) return error(res, 'CONFLICT', 'User with this email already exists');

    const tempPassword = uuidv4().slice(0, 12);
    const passwordHash = await bcrypt.hash(tempPassword, 12);
    const verifyToken = uuidv4();

    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: { tenantId: req.user.tenantId, email, firstName, lastName, role, passwordHash },
      });
      await tx.authToken.create({
        data: { userId: u.id, type: 'EMAIL_VERIFY', token: verifyToken, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) },
      });
      return u;
    });

    const { verificationEmailHtml } = require('../services/email.service');
    await dispatchEmail('verify-email', {
      to: email,
      subject: `You've been invited to LeanStock`,
      html: `<p>You've been invited by your team. Your temporary password is: <strong>${tempPassword}</strong></p>` + verificationEmailHtml(firstName, verifyToken),
    });

    return created(res, { id: user.id, email, role, message: 'Invitation sent' });
  } catch (err) { next(err); }
});

/**
 * @route  PATCH /api/users/:id
 * @desc   Update user role or status
 */
router.patch('/:id', validate(updateUserSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!user) return error(res, 'NOT_FOUND', 'User not found');
    if (user.id === req.user.id) return error(res, 'BAD_REQUEST', 'Cannot modify your own role/status');
    const updated = await prisma.user.update({ where: { id: req.params.id }, data: req.body, select: { id: true, email: true, firstName: true, lastName: true, role: true, isActive: true } });
    return ok(res, updated);
  } catch (err) { next(err); }
});

module.exports = router;