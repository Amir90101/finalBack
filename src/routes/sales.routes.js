const express = require('express');
const prisma = require('../utils/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const response = require('../utils/response');
const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const sales = await prisma.salesRecord.findMany({
      include: {
        product: true,
        location: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return response.ok(res, sales);
  } catch (err) {
    next(err);
  }
});

router.post('/', authorize('MANAGER'), async (req, res, next) => {
  try {
    const sale = await prisma.salesRecord.create({
      data: {
        product: {
          connect: {
            id: req.body.productId,
          },
        },
        location: {
          connect: {
            id: req.body.locationId,
          },
        },
        quantity: req.body.quantity,
        soldAt: req.body.soldAt || new Date(),
      },
      include: {
        product: true,
        location: true,
      },
    });

    return response.created(res, sale);
  } catch (err) {
    next(err);
  }
});

module.exports = router;