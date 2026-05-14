// src/routes/inventory.routes.js
const express = require('express');
const router = express.Router();
const inv = require('../services/inventory.service');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const v = require('../validators');
const { ok, created, paginated, error } = require('../utils/response');

// All inventory routes require authentication
router.use(authenticate);

/**
 * @route  GET /api/inventory
 * @desc   List inventory (filterable by location, product)
 */
router.get('/', async (req, res, next) => {
  try {
    const { locationId, productId, page = '1', pageSize = '20' } = req.query;
    const { items, total } = await inv.getInventory(req.user.tenantId, {
      locationId, productId,
      page: parseInt(page), pageSize: parseInt(pageSize),
    });
    return paginated(res, items, { page: parseInt(page), pageSize: parseInt(pageSize), total });
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/inventory/adjust
 * @desc   Manually adjust stock (restock, correction)
 */
router.post('/adjust', authorize('MANAGER'), validate(v.adjustInventorySchema), async (req, res, next) => {
  try {
    const result = await inv.adjustInventory(req.user.tenantId, req.body);
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/inventory/sale
 * @desc   Record a sale (decrement stock, log sales history)
 */
router.post('/sale', authorize('STAFF'), validate(v.recordSaleSchema), async (req, res, next) => {
  try {
    const result = await inv.recordSale(req.user.tenantId, req.body);
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/inventory/reserve
 * @desc   Reserve stock via Redis lock (during checkout)
 */
router.post('/reserve', async (req, res, next) => {
  try {
    const { productId, locationId, quantity, sessionId } = req.body;
    if (!productId || !locationId || !quantity || !sessionId) {
      return error(res, 'BAD_REQUEST', 'productId, locationId, quantity, sessionId are required');
    }
    const result = await inv.reserveStock(req.user.tenantId, { productId, locationId, quantity, sessionId });
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/inventory/reserve/confirm
 * @desc   Confirm reservation (complete purchase)
 */
router.post('/reserve/confirm', async (req, res, next) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) return error(res, 'BAD_REQUEST', 'sessionId required');
    const result = await inv.confirmReservation(sessionId);
    return ok(res, result);
  } catch (err) { next(err); }
});

/**
 * @route  POST /api/inventory/reserve/release
 * @desc   Release reservation (cart abandonment)
 */
router.post('/reserve/release', async (req, res, next) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) return error(res, 'BAD_REQUEST', 'sessionId required');
    await inv.releaseReservation(sessionId);
    return ok(res, { message: 'Reservation released' });
  } catch (err) { next(err); }
});

/**
 * @route  GET /api/inventory/forecast/:productId
 * @desc   Get demand forecast (moving average) for a product
 */
router.get('/forecast/:productId', async (req, res, next) => {
  try {
    const result = await inv.getForecast(req.user.tenantId, req.params.productId);
    return ok(res, result);
  } catch (err) { next(err); }
});

module.exports = router;