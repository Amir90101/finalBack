const express = require('express');

const prisma = require('../utils/prisma');

const { authenticate, authorize } = require('../middleware/auth');

const {
  ok,
  created,
  paginated,
  error,
} = require('../utils/response');

const router = express.Router();

// all inventory routes require auth
router.use(authenticate);

// GET inventory (paginated)
router.get('/', async (req, res, next) => {
  try {
    const { page = '1', pageSize = '20', locationId, productId } = req.query;
    const where = {
      product: { tenantId: req.user.tenantId },
      ...(locationId && { locationId }),
      ...(productId && { productId }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.inventory.findMany({
        where,
        include: { product: true, location: true },
        skip: (parseInt(page) - 1) * parseInt(pageSize),
        take: parseInt(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.inventory.count({ where }),
    ]);
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) {
    next(err);
  }
});

// CREATE or ADJUST inventory item (upsert — increments quantity if record exists)
router.post('/', authorize('MANAGER'), async (req, res, next) => {
  try {
    const {
      productId,
      locationId,
      quantity,
      currentPrice,
    } = req.body;

    // Verify product belongs to tenant
    const product = await prisma.product.findFirst({ where: { id: productId, tenantId: req.user.tenantId } });
    if (!product) return error(res, 'NOT_FOUND', 'Product not found');

    // Verify location belongs to tenant
    const location = await prisma.location.findFirst({ where: { id: locationId, tenantId: req.user.tenantId } });
    if (!location) return error(res, 'NOT_FOUND', 'Location not found');

    const inventory = await prisma.inventory.upsert({
      where: {
        productId_locationId: {
          productId,
          locationId,
        },
      },

      update: {
        quantity: {
          increment: quantity,
        },
        ...(currentPrice !== undefined && { currentPrice }),
        lastRestockedAt: quantity > 0 ? new Date() : undefined,
      },

      create: {
        product: { connect: { id: productId } },
        location: { connect: { id: locationId } },
        quantity,
        currentPrice: currentPrice ?? 0,
        lastRestockedAt: new Date(),
      },

      include: {
        product: true,
        location: true,
      },
    });

    return created(res, inventory);
  } catch (err) {
    next(err);
  }
});

module.exports = router;