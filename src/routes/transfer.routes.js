// src/routes/transfer.routes.js
const express = require('express');
const router = express.Router();
const { createTransfer, completeTransfer, cancelTransfer } = require('../services/inventory.service');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createTransferSchema } = require('../validators');
const { ok, created, paginated } = require('../utils/response');
const prisma = require('../utils/prisma');

router.use(authenticate);

/**
 * @route  GET /api/transfers
 * @desc   List stock transfers for tenant
 */
router.get('/', async (req, res, next) => {
  try {
    const { status, page = '1', pageSize = '20' } = req.query;
    const where = {
      from: { tenantId: req.user.tenantId },
      ...(status && { status }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.stockTransfer.findMany({
        where,
        include: { from: true, to: true, createdBy: { select: { firstName: true, lastName: true } }, items: { include: { product: true } } },
        skip: (parseInt(page) - 1) * parseInt(pageSize),
        take: parseInt(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.stockTransfer.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

/**
 * @route  GET /api/transfers/:id
 * @desc   Get single transfer detail
 */
router.get('/:id', async (req, res, next) => {
  try {
    const transfer = await prisma.stockTransfer.findFirst({
      where: { id: req.params.id, from: { tenantId: req.user.tenantId } },
      include: { from: true, to: true, items: { include: { product: true } }, createdBy: { select: { firstName: true, lastName: true } } },
    });
    if (!transfer) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Transfer not found' } });
    return ok(res, transfer);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/transfers
 * @desc   Create stock transfer (deducts source immediately)
 */
router.post('/', authorize('MANAGER'), validate(createTransferSchema), async (req, res, next) => {
  try {
    const result = await createTransfer(req.user.tenantId, req.user.id, req.body);
    return created(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  PATCH /api/transfers/:id/complete
 * @desc   Complete transfer (adds to destination)
 */
router.patch('/:id/complete', authorize('MANAGER'), async (req, res, next) => {
  try {
    const result = await completeTransfer(req.user.tenantId, req.params.id, req.user.id);
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  PATCH /api/transfers/:id/cancel
 * @desc   Cancel transfer (restores source stock)
 */
router.patch('/:id/cancel', authorize('MANAGER'), async (req, res, next) => {
  try {
    const result = await cancelTransfer(req.user.tenantId, req.params.id);
    return ok(res, result);
  } catch (err) { next(err); }
});

module.exports = router;
