// src/routes/location.routes.js
const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createLocationSchema } = require('../validators');
const { ok, created, paginated, error } = require('../utils/response');
const prisma = require('../utils/prisma');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { page = '1', pageSize = '20' } = req.query;
    const { active } = req.query;
    const where = { tenantId: req.user.tenantId };
    if (active === 'true') where.isActive = true;
    const [items, total] = await prisma.$transaction([
      prisma.location.findMany({ where, skip: (parseInt(page) - 1) * parseInt(pageSize), take: parseInt(pageSize), orderBy: { name: 'asc' } }),
      prisma.location.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const loc = await prisma.location.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!loc) return error(res, 'NOT_FOUND', 'Location not found');
    return ok(res, loc);
  } catch (err) { next(err); }
});

router.post('/', authorize('TENANT_ADMIN'), validate(createLocationSchema), async (req, res, next) => {
  try {
    const loc = await prisma.location.create({ data: { ...req.body, tenantId: req.user.tenantId } });
    return created(res, loc);
  } catch (err) {
    if (err.code === 'P2002') return error(res, 'CONFLICT', 'Location name already exists');
    next(err);
  }
});

router.patch('/:id', authorize('TENANT_ADMIN'), validate(createLocationSchema.partial()), async (req, res, next) => {
  try {
    const loc = await prisma.location.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!loc) return error(res, 'NOT_FOUND', 'Location not found');
    const updated = await prisma.location.update({ where: { id: req.params.id }, data: req.body });
    return ok(res, updated);
  } catch (err) { next(err); }
});

router.delete('/:id', authorize('TENANT_ADMIN'), async (req, res, next) => {
  try {
    const loc = await prisma.location.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!loc) return error(res, 'NOT_FOUND', 'Location not found');
    await prisma.location.update({ where: { id: req.params.id }, data: { isActive: false } });
    return ok(res, { message: 'Location deactivated' });
  } catch (err) { next(err); }
});

module.exports = router;