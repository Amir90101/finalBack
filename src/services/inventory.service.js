// src/services/inventory.service.js
const prisma = require('../utils/prisma');
const { getRedis } = require('../utils/redis');
const { dispatchEmail } = require('./queue.service');
const { reorderAlertEmailHtml } = require('./email.service');
const logger = require('../utils/logger');

const RESERVATION_TTL = 15 * 60; // 15 minutes in seconds

// ─── Inventory Queries ────────────────────────────────────────────────────────

async function getInventory(tenantId, { locationId, productId, page = 1, pageSize = 20 }) {
  const where = {
    product: { tenantId },
    ...(locationId && { locationId }),
    ...(productId && { productId }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.inventory.findMany({
      where,
      include: { product: true, location: true },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.inventory.count({ where }),
  ]);
  return { items, total };
}

// ─── Adjust Stock (manual restock / correction) ───────────────────────────────

async function adjustInventory(tenantId, { locationId, productId, quantity, reason }) {
  // Verify location and product belong to tenant
  const [location, product] = await Promise.all([
    prisma.location.findFirst({ where: { id: locationId, tenantId } }),
    prisma.product.findFirst({ where: { id: productId, tenantId } }),
  ]);
  if (!location) throw { code: 'NOT_FOUND', message: 'Location not found' };
  if (!product) throw { code: 'NOT_FOUND', message: 'Product not found' };

  const inv = await prisma.inventory.upsert({
    where: { productId_locationId: { productId, locationId } },
    create: {
      productId, locationId,
      quantity: Math.max(0, quantity),
      currentPrice: product.sellingPrice,
      ...(quantity > 0 && { lastRestockedAt: new Date() }),
    },
    update: {
      quantity: { increment: quantity },
      ...(quantity > 0 && { lastRestockedAt: new Date(), deadStockDays: 0, discountPct: 0 }),
    },
  });

  logger.info(`Inventory adjusted: product=${productId} location=${locationId} qty=${quantity} reason=${reason}`);
  return inv;
}

// ─── Record Sale (decrements stock + sales history) ───────────────────────────

async function recordSale(tenantId, { locationId, productId, quantity }) {
  const inv = await prisma.inventory.findFirst({
    where: { productId, locationId, product: { tenantId } },
  });
  if (!inv) throw { code: 'NOT_FOUND', message: 'Inventory record not found' };
  if (inv.quantity < quantity) throw { code: 'BAD_REQUEST', message: `Insufficient stock. Available: ${inv.quantity}` };

  const [updatedInv] = await prisma.$transaction([
    prisma.inventory.update({
      where: { productId_locationId: { productId, locationId } },
      data: { quantity: { decrement: quantity }, lastSoldAt: new Date() },
    }),
    prisma.salesRecord.create({ data: { productId, locationId, quantity } }),
  ]);

  // Check if reorder point breached
  await checkAndSuggestReorder(tenantId, productId, updatedInv.quantity);

  return updatedInv;
}

// ─── Redis Reservation System ─────────────────────────────────────────────────

async function reserveStock(tenantId, { productId, locationId, quantity, sessionId }) {
  const redis = getRedis();
  const key = `reservation:${tenantId}:${productId}:${locationId}`;

  // Check available stock
  const inv = await prisma.inventory.findFirst({
    where: { productId, locationId, product: { tenantId } },
  });
  if (!inv) throw { code: 'NOT_FOUND', message: 'Inventory not found' };

  // Use Redis atomic INCRBY to track total reserved
  const currentReserved = parseInt(await redis.get(key) || '0');
  const availableForReserve = inv.quantity - currentReserved;

  if (availableForReserve < quantity) {
    throw { code: 'CONFLICT', message: `Only ${availableForReserve} units available for reservation` };
  }

  // Store reservation details
  const reservationKey = `reservation:session:${sessionId}`;
  await redis.multi()
    .incrby(key, quantity)
    .expire(key, RESERVATION_TTL)
    .setex(reservationKey, RESERVATION_TTL, JSON.stringify({ productId, locationId, quantity, tenantId }))
    .exec();

  return { reserved: quantity, expiresInSeconds: RESERVATION_TTL };
}

async function releaseReservation(sessionId) {
  const redis = getRedis();
  const reservationKey = `reservation:session:${sessionId}`;
  const raw = await redis.get(reservationKey);
  if (!raw) return; // Already expired

  const { productId, locationId, quantity, tenantId } = JSON.parse(raw);
  const key = `reservation:${tenantId}:${productId}:${locationId}`;
  await redis.multi()
    .decrby(key, quantity)
    .del(reservationKey)
    .exec();
}

async function confirmReservation(sessionId) {
  const redis = getRedis();
  const reservationKey = `reservation:session:${sessionId}`;
  const raw = await redis.get(reservationKey);
  if (!raw) throw { code: 'NOT_FOUND', message: 'Reservation not found or expired' };

  const { productId, locationId, quantity, tenantId } = JSON.parse(raw);

  // Deduct from actual inventory + remove reservation
  await recordSale(tenantId, { productId, locationId, quantity });
  await releaseReservation(sessionId);
  return { confirmed: true };
}

// ─── ACID Stock Transfer ──────────────────────────────────────────────────────

async function createTransfer(tenantId, userId, { fromId, toId, notes, items }) {
  // Validate both locations belong to tenant
  const [from, to] = await Promise.all([
    prisma.location.findFirst({ where: { id: fromId, tenantId } }),
    prisma.location.findFirst({ where: { id: toId, tenantId } }),
  ]);
  if (!from) throw { code: 'NOT_FOUND', message: 'Source location not found' };
  if (!to) throw { code: 'NOT_FOUND', message: 'Destination location not found' };
  if (fromId === toId) throw { code: 'BAD_REQUEST', message: 'Source and destination cannot be the same' };

  // Validate sufficient stock for all items
  for (const item of items) {
    const inv = await prisma.inventory.findFirst({
      where: { productId: item.productId, locationId: fromId, product: { tenantId } },
    });
    if (!inv || inv.quantity < item.quantity) {
      const prod = await prisma.product.findUnique({ where: { id: item.productId } });
      throw { code: 'BAD_REQUEST', message: `Insufficient stock for ${prod?.name || item.productId}. Available: ${inv?.quantity || 0}` };
    }
  }

  // ACID transaction: create transfer record + deduct source stock
  const transfer = await prisma.$transaction(async (tx) => {
    const t = await tx.stockTransfer.create({
      data: {
        fromId, toId, createdById: userId, notes,
        status: 'PENDING',
        items: { create: items },
      },
      include: { items: true, from: true, to: true },
    });

    // Deduct from source immediately (items are "in transit")
    for (const item of items) {
      await tx.inventory.update({
        where: { productId_locationId: { productId: item.productId, locationId: fromId } },
        data: { quantity: { decrement: item.quantity } },
      });
    }
    return t;
  });

  return transfer;
}

async function completeTransfer(tenantId, transferId, approverId) {
  const transfer = await prisma.stockTransfer.findFirst({
    where: { id: transferId, from: { tenantId }, status: 'PENDING' },
    include: { items: { include: { product: true } }, from: true, to: true },
  });
  if (!transfer) throw { code: 'NOT_FOUND', message: 'Transfer not found or already processed' };

  // ACID: add to destination + update status
  await prisma.$transaction(async (tx) => {
    for (const item of transfer.items) {
      await tx.inventory.upsert({
        where: { productId_locationId: { productId: item.productId, locationId: transfer.toId } },
        create: {
          productId: item.productId,
          locationId: transfer.toId,
          quantity: item.quantity,
          currentPrice: item.product.sellingPrice,
          lastRestockedAt: new Date(),
        },
        update: { quantity: { increment: item.quantity }, lastRestockedAt: new Date() },
      });
    }
    await tx.stockTransfer.update({
      where: { id: transferId },
      data: { status: 'COMPLETED', approvedById: approverId, completedAt: new Date() },
    });
  });

  // Dispatch email notification (async — non-blocking)
  const approver = await prisma.user.findUnique({ where: { id: approverId } });
  const { transferCompletedEmailHtml } = require('./email.service');
  await dispatchEmail('transfer-completed', {
    to: approver.email,
    subject: `Transfer #${transferId.slice(0, 8)} Completed`,
    html: transferCompletedEmailHtml(approver, transfer),
  });

  return { message: 'Transfer completed successfully' };
}

async function cancelTransfer(tenantId, transferId) {
  const transfer = await prisma.stockTransfer.findFirst({
    where: { id: transferId, from: { tenantId }, status: 'PENDING' },
    include: { items: true },
  });
  if (!transfer) throw { code: 'NOT_FOUND', message: 'Transfer not found or not cancellable' };

  // ACID: restore source stock + cancel
  await prisma.$transaction(async (tx) => {
    for (const item of transfer.items) {
      await tx.inventory.update({
        where: { productId_locationId: { productId: item.productId, locationId: transfer.fromId } },
        data: { quantity: { increment: item.quantity } },
      });
    }
    await tx.stockTransfer.update({ where: { id: transferId }, data: { status: 'CANCELLED' } });
  });

  return { message: 'Transfer cancelled and stock restored' };
}

// ─── Reorder Suggestion ───────────────────────────────────────────────────────

async function checkAndSuggestReorder(tenantId, productId, currentQty) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { supplierProducts: { include: { supplier: true } } },
  });
  if (!product || currentQty > product.reorderPoint) return;

  // Check if active suggestion already exists
  const existing = await prisma.reorderSuggestion.findFirst({
    where: { productId, status: { in: ['SUGGESTED', 'APPROVED', 'ORDERED'] } },
  });
  if (existing) return;

  // Compute forecasted demand (7-day moving average)
  const forecast = await computeMovingAverage(productId, 30);

  const suggestion = await prisma.reorderSuggestion.create({
    data: {
      productId,
      supplierId: product.supplierProducts[0]?.supplierId || null,
      suggestedQty: product.reorderQty,
      forecastedDemand: forecast,
      status: 'SUGGESTED',
    },
    include: { product: true },
  });

  // Email tenant admins
  const admins = await prisma.user.findMany({
    where: { tenantId, role: { in: ['TENANT_ADMIN', 'MANAGER'] }, isActive: true },
    take: 3,
  });
  for (const admin of admins) {
    await dispatchEmail('reorder-alert', {
      to: admin.email,
      subject: `⚠️ Reorder Alert: ${product.name} is low`,
      html: reorderAlertEmailHtml(admin, [suggestion]),
    });
  }
}

// ─── Forecasting: Simple Moving Average ──────────────────────────────────────

async function computeMovingAverage(productId, days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const result = await prisma.salesRecord.aggregate({
    where: { productId, soldAt: { gte: since } },
    _sum: { quantity: true },
  });
  const totalSold = result._sum.quantity || 0;
  return Math.round((totalSold / days) * 100) / 100; // units/day
}

async function getForecast(tenantId, productId) {
  const product = await prisma.product.findFirst({ where: { id: productId, tenantId } });
  if (!product) throw { code: 'NOT_FOUND', message: 'Product not found' };

  const avgPerDay = await computeMovingAverage(productId, 30);
  const daysUntilStockout = avgPerDay > 0
    ? Math.floor((await prisma.inventory.aggregate({
        where: { productId },
        _sum: { quantity: true },
      }))._sum.quantity / avgPerDay)
    : null;

  return {
    productId,
    avgDailySales: avgPerDay,
    recommendedReorderQty: product.reorderQty,
    reorderPoint: product.reorderPoint,
    leadTimeDays: product.leadTimeDays,
    daysUntilStockout,
    shouldReorderNow: daysUntilStockout !== null && daysUntilStockout <= product.leadTimeDays,
  };
}

module.exports = {
  getInventory, adjustInventory, recordSale,
  reserveStock, releaseReservation, confirmReservation,
  createTransfer, completeTransfer, cancelTransfer,
  getForecast, computeMovingAverage,
};