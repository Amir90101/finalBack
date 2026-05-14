// src/routes/admin.routes.js
const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { ok, paginated } = require('../utils/response');
const prisma = require('../utils/prisma');

router.use(authenticate, authorize('SUPER_ADMIN'));

/**
 * @route  GET /api/admin/tenants
 * @desc   List all tenants (super admin only)
 */
router.get('/tenants', async (req, res, next) => {
  try {
    const { page = '1', pageSize = '20' } = req.query;
    const [items, total] = await prisma.$transaction([
      prisma.tenant.findMany({
        include: { _count: { select: { users: true, products: true, locations: true } } },
        skip: (parseInt(page) - 1) * parseInt(pageSize),
        take: parseInt(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tenant.count(),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

/**
 * @route  GET /api/admin/audit-logs
 * @desc   Global audit log (super admin)
 */
router.get('/audit-logs', async (req, res, next) => {
  try {
    const { tenantId, page = '1', pageSize = '50' } = req.query;
    const where = tenantId ? { tenantId } : {};
    const [items, total] = await prisma.$transaction([
      prisma.auditLog.findMany({ where, include: { user: { select: { email: true, firstName: true, lastName: true } } }, skip: (parseInt(page) - 1) * parseInt(pageSize), take: parseInt(pageSize), orderBy: { createdAt: 'desc' } }),
      prisma.auditLog.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

/**
 * @route  GET /api/admin/queue-stats
 * @desc   View BullMQ queue statistics
 */
router.get('/queue-stats', async (req, res, next) => {
  try {
    const { getEmailQueue, getInventoryQueue } = require('../services/queue.service');
    const [emailCounts, invCounts] = await Promise.all([
      getEmailQueue().getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
      getInventoryQueue().getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
    ]);
    return ok(res, { emailQueue: emailCounts, inventoryQueue: invCounts });
  } catch (err) { next(err); }
});

module.exports = router;