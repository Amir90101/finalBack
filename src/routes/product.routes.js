// src/routes/product.routes.js
const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createProductSchema, updateProductSchema } = require('../validators');
const { ok, created, paginated, error } = require('../utils/response');
const prisma = require('../utils/prisma');
const upload = require('../middleware/upload');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { categoryId, search, page = '1', pageSize = '20' } = req.query;
    const where = {
      tenantId: req.user.tenantId,
      ...(categoryId && { categoryId }),
      ...(search && { OR: [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }] }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.product.findMany({ where, include: { category: true }, skip: (parseInt(page) - 1) * parseInt(pageSize), take: parseInt(pageSize), orderBy: { name: 'asc' } }),
      prisma.product.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId }, include: { category: true, supplierProducts: { include: { supplier: true } } } });
    if (!product) return error(res, 'NOT_FOUND', 'Product not found');
    return ok(res, product);
  } catch (err) { next(err); }
});

router.post('/upload-image', authorize('MANAGER', 'TENANT_ADMIN', 'SUPER_ADMIN'), upload.single('image'), async (req, res, next) => {
  if (!req.file) return error(res, 'BAD_REQUEST', 'No image uploaded');
  const imageUrl = `/uploads/${req.file.filename}`;
  return ok(res, { imageUrl });
});

router.post('/', authorize('MANAGER'), validate(createProductSchema), async (req, res, next) => {
  try {
    const categoryName = req.body.categoryName || 'General';
    const product = await prisma.product.create({
      data: {
        sku: req.body.sku,
        name: req.body.name,
        imageUrl: req.body.imageUrl || null,
        costPrice: req.body.costPrice,
        sellingPrice: req.body.sellingPrice,
        reorderPoint: req.body.reorderPoint ?? 10,
        reorderQty: req.body.reorderQty ?? 50,
        tenant: { connect: { id: req.user.tenantId } },
        category: {
          connectOrCreate: {
            where: { tenantId_name: { tenantId: req.user.tenantId, name: categoryName } },
            create: { name: categoryName, tenant: { connect: { id: req.user.tenantId } } },
          },
        },
      },
    });
    return created(res, product);
  } catch (err) {
    if (err.code === 'P2002') {
      return error(res, 'CONFLICT', 'SKU already exists in this tenant');
    }
    next(err);
  }
});

router.patch('/:id', authorize('MANAGER'), validate(updateProductSchema), async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!product) return error(res, 'NOT_FOUND', 'Product not found');
    const { categoryName, ...updateData } = req.body;
    const updated = await prisma.product.update({ where: { id: req.params.id }, data: updateData });
    return ok(res, updated);
  } catch (err) { next(err); }
});

router.delete('/:id', authorize('TENANT_ADMIN'), async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
    if (!product) return error(res, 'NOT_FOUND', 'Product not found');
    await prisma.product.delete({ where: { id: req.params.id } });
    return ok(res, { message: 'Product deleted' });
  } catch (err) { next(err); }
});

module.exports = router;