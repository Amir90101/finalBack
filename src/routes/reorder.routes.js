// src/routes/reorder.routes.js
const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { ok, paginated, error } = require('../utils/response');
const prisma = require('../utils/prisma');

router.use(authenticate);

/**
 * @route  GET /api/reorders
 * @desc   List reorder suggestions for tenant
 */
router.get('/', async (req, res, next) => {
  try {
    const { status, page = '1', pageSize = '20' } = req.query;
    const where = {
      product: { tenantId: req.user.tenantId },
      ...(status && { status }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.reorderSuggestion.findMany({ where, include: { product: true, supplier: true }, skip: (parseInt(page) - 1) * parseInt(pageSize), take: parseInt(pageSize), orderBy: { createdAt: 'desc' } }),
      prisma.reorderSuggestion.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

/**
 * @route  PATCH /api/reorders/:id/approve
 * @desc   Approve reorder suggestion
 */
router.patch('/:id/approve', authorize('MANAGER'), async (req, res, next) => {
  try {
    const s = await prisma.reorderSuggestion.findFirst({ where: { id: req.params.id, product: { tenantId: req.user.tenantId } } });
    if (!s) return error(res, 'NOT_FOUND', 'Suggestion not found');
    if (s.status !== 'SUGGESTED') return error(res, 'BAD_REQUEST', `Cannot approve a suggestion with status: ${s.status}`);
    const updated = await prisma.reorderSuggestion.update({ where: { id: req.params.id }, data: { status: 'APPROVED' } });
    return ok(res, updated);
  } catch (err) { next(err); }
});

/**
 * @route  PATCH /api/reorders/:id/order
 * @desc   Mark reorder as ordered (PO sent to supplier)
 */
router.patch('/:id/order', authorize('MANAGER'), async (req, res, next) => {
  try {
    const s = await prisma.reorderSuggestion.findFirst({ where: { id: req.params.id, product: { tenantId: req.user.tenantId } } });
    if (!s) return error(res, 'NOT_FOUND', 'Suggestion not found');
    const updated = await prisma.reorderSuggestion.update({ where: { id: req.params.id }, data: { status: 'ORDERED' } });
    return ok(res, updated);
  } catch (err) { next(err); }
});

/**
 * @route  PATCH /api/reorders/:id/cancel
 * @desc   Cancel reorder suggestion
 */
router.patch('/:id/cancel', authorize('MANAGER'), async (req, res, next) => {
  try {
    const s = await prisma.reorderSuggestion.findFirst({ where: { id: req.params.id, product: { tenantId: req.user.tenantId } } });
    if (!s) return error(res, 'NOT_FOUND', 'Suggestion not found');
    const updated = await prisma.reorderSuggestion.update({ where: { id: req.params.id }, data: { status: 'CANCELLED' } });
    return ok(res, updated);
  } catch (err) { next(err); }
});

module.exports = router;