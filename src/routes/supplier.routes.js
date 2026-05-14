// src/routes/supplier.routes.js
const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createSupplierSchema, supplierProductSchema } = require('../validators');
const { ok, created, paginated, error } = require('../utils/response');
const prisma = require('../utils/prisma');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { page = '1', pageSize = '20' } = req.query;
    const where = { tenantId: req.user.tenantId };
    const [items, total] = await prisma.$transaction([
      prisma.supplier.findMany({ where, include: { supplierProducts: { include: { product: true } } }, skip: (parseInt(page) - 1) * parseInt(pageSize), take: parseInt(pageSize) }),
      prisma.supplier.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

router.post('/', authorize('MANAGER'), validate(createSupplierSchema), async (req, res, next) => {
  try {
    const supplier = await prisma.supplier.create({ data: { ...req.body, tenantId: req.user.tenantId } });
    return created(res, supplier);
  } catch (err) { next(err); }
});

router.post('/:id/products', authorize('MANAGER'), validate(supplierProductSchema), async (req, res, next) => {
  try {
    // Ensure product belongs to tenant
    const product = await prisma.product.findFirst({ where: { id: req.body.productId, tenantId: req.user.tenantId } });
    if (!product) return error(res, 'NOT_FOUND', 'Product not found');

    const sp = await prisma.supplierProduct.upsert({
      where: { supplierId_productId: { supplierId: req.params.id, productId: req.body.productId } },
      create: { supplierId: req.params.id, ...req.body },
      update: { unitCost: req.body.unitCost, moq: req.body.moq },
    });
    return ok(res, sp);
  } catch (err) { next(err); }
});

router.patch('/:id', authorize('MANAGER'), validate(createSupplierSchema.partial()), async (req, res, next) => {
  try {
    const supplier = await prisma.supplier.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!supplier) return error(res, 'NOT_FOUND', 'Supplier not found');
    const updated = await prisma.supplier.update({ where: { id: req.params.id }, data: req.body });
    return ok(res, updated);
  } catch (err) { next(err); }
});

router.delete('/:id', authorize('TENANT_ADMIN'), async (req, res, next) => {
  try {
    const supplier = await prisma.supplier.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!supplier) return error(res, 'NOT_FOUND', 'Supplier not found');
    await prisma.supplier.delete({ where: { id: req.params.id } });
    return ok(res, { message: 'Supplier deleted' });
  } catch (err) { next(err); }
});

module.exports = router;