// tests/unit/forecasting.test.js
// Tests the pure statistical logic — no DB required

const { describe, it, expect, beforeEach, jest } = require('@jest/globals');

// ─── Moving Average Tests ─────────────────────────────────────────────────────

describe('computeMovingAverage', () => {
  // We mock prisma to test the pure calculation logic
  jest.mock('../../src/utils/prisma', () => ({
    salesRecord: {
      aggregate: jest.fn(),
    },
  }));

  it('returns 0 when no sales exist', async () => {
    const prisma = require('../../src/utils/prisma');
    prisma.salesRecord.aggregate.mockResolvedValue({ _sum: { quantity: null } });

    const { computeMovingAverage } = require('../../src/services/inventory.service');
    const result = await computeMovingAverage('product-id', 30);
    expect(result).toBe(0);
  });

  it('correctly calculates daily average', async () => {
    const prisma = require('../../src/utils/prisma');
    prisma.salesRecord.aggregate.mockResolvedValue({ _sum: { quantity: 300 } });

    const { computeMovingAverage } = require('../../src/services/inventory.service');
    const result = await computeMovingAverage('product-id', 30);
    expect(result).toBe(10); // 300 / 30 = 10 units/day
  });

  it('rounds to 2 decimal places', async () => {
    const prisma = require('../../src/utils/prisma');
    prisma.salesRecord.aggregate.mockResolvedValue({ _sum: { quantity: 100 } });

    const { computeMovingAverage } = require('../../src/services/inventory.service');
    const result = await computeMovingAverage('product-id', 30);
    expect(result).toBe(3.33); // 100 / 30 = 3.3333... → 3.33
  });
});

// ─── Dead Stock Decay Algorithm Tests ────────────────────────────────────────

describe('Dead Stock Decay Algorithm', () => {
  function applyDecay(deadStockDays, currentDiscountPct, sellingPrice) {
    const DECAY_INTERVAL_DAYS = 3;
    const DECAY_RATE = 10;
    const MAX_DISCOUNT = 50;

    const newDeadDays = deadStockDays + 1;
    let newDiscount = currentDiscountPct;

    if (newDeadDays % DECAY_INTERVAL_DAYS === 0) {
      newDiscount = Math.min(currentDiscountPct + DECAY_RATE, MAX_DISCOUNT);
    }

    const newPrice = sellingPrice * (1 - newDiscount / 100);
    return { newDeadDays, newDiscount, newPrice: Math.round(newPrice * 100) / 100 };
  }

  it('applies 10% discount on day 3', () => {
    const result = applyDecay(2, 0, 1000);
    expect(result.newDiscount).toBe(10);
    expect(result.newPrice).toBe(900);
  });

  it('applies another 10% on day 6', () => {
    const result = applyDecay(5, 10, 1000);
    expect(result.newDiscount).toBe(20);
    expect(result.newPrice).toBe(800);
  });

  it('no discount on non-interval days', () => {
    const result = applyDecay(3, 10, 1000);
    expect(result.newDiscount).toBe(10); // unchanged
  });

  it('caps discount at 50%', () => {
    const result = applyDecay(14, 50, 1000);
    expect(result.newDiscount).toBe(50);
    expect(result.newPrice).toBe(500);
  });

  it('will not exceed 50% cap from lower value', () => {
    const result = applyDecay(11, 45, 1000);
    expect(result.newDiscount).toBe(50); // 45 + 10 capped at 50
  });
});

// ─── Reorder Logic Tests ──────────────────────────────────────────────────────

describe('Reorder Point Logic', () => {
  function shouldReorder(currentQty, reorderPoint) {
    return currentQty <= reorderPoint;
  }

  function daysUntilStockout(currentQty, avgDailySales) {
    if (avgDailySales === 0) return null;
    return Math.floor(currentQty / avgDailySales);
  }

  function shouldReorderUrgently(currentQty, reorderPoint, avgDailySales, leadTimeDays) {
    if (!shouldReorder(currentQty, reorderPoint)) return false;
    const days = daysUntilStockout(currentQty, avgDailySales);
    if (days === null) return false;
    return days <= leadTimeDays;
  }

  it('triggers reorder when at reorder point', () => {
    expect(shouldReorder(10, 10)).toBe(true);
  });

  it('triggers reorder when below reorder point', () => {
    expect(shouldReorder(5, 10)).toBe(true);
  });

  it('does not trigger reorder above point', () => {
    expect(shouldReorder(11, 10)).toBe(false);
  });

  it('calculates days until stockout correctly', () => {
    expect(daysUntilStockout(100, 10)).toBe(10);
  });

  it('returns null when no sales history', () => {
    expect(daysUntilStockout(100, 0)).toBeNull();
  });

  it('marks urgent when stockout < lead time', () => {
    // 5 units left, selling 2/day → 2 days until stockout, lead time is 7 days → URGENT
    expect(shouldReorderUrgently(5, 10, 2, 7)).toBe(true);
  });

  it('not urgent when plenty of time', () => {
    // 100 units, selling 2/day → 50 days, lead time 7 → not urgent
    expect(shouldReorderUrgently(100, 10, 2, 7)).toBe(false);
  });
});

// ─── RBAC Level Tests ────────────────────────────────────────────────────────

describe('RBAC Role Hierarchy', () => {
  const ROLE_LEVELS = { STAFF: 0, MANAGER: 1, TENANT_ADMIN: 2, SUPER_ADMIN: 3 };

  function canAccess(userRole, requiredRole) {
    return ROLE_LEVELS[userRole] >= ROLE_LEVELS[requiredRole];
  }

  it('STAFF cannot access MANAGER routes', () => {
    expect(canAccess('STAFF', 'MANAGER')).toBe(false);
  });

  it('MANAGER can access STAFF routes', () => {
    expect(canAccess('MANAGER', 'STAFF')).toBe(true);
  });

  it('TENANT_ADMIN can access all tenant routes', () => {
    expect(canAccess('TENANT_ADMIN', 'MANAGER')).toBe(true);
    expect(canAccess('TENANT_ADMIN', 'STAFF')).toBe(true);
  });

  it('SUPER_ADMIN can access everything', () => {
    expect(canAccess('SUPER_ADMIN', 'TENANT_ADMIN')).toBe(true);
  });

  it('STAFF cannot access TENANT_ADMIN routes', () => {
    expect(canAccess('STAFF', 'TENANT_ADMIN')).toBe(false);
  });
});