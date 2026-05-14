// tests/unit/validators.test.js
const { describe, it, expect } = require('@jest/globals');
const v = require('../../src/validators');

describe('Register Schema Validation', () => {
  const valid = {
    tenantName: 'My Store',
    tenantSlug: 'my-store',
    email: 'admin@mystore.com',
    password: 'Secure1234',
    firstName: 'John',
    lastName: 'Doe',
  };

  it('accepts valid registration data', () => {
    expect(v.registerSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects invalid email', () => {
    expect(v.registerSchema.safeParse({ ...valid, email: 'not-an-email' }).success).toBe(false);
  });

  it('rejects short password', () => {
    expect(v.registerSchema.safeParse({ ...valid, password: '123' }).success).toBe(false);
  });

  it('rejects invalid tenant slug (uppercase)', () => {
    expect(v.registerSchema.safeParse({ ...valid, tenantSlug: 'MY-STORE' }).success).toBe(false);
  });

  it('rejects slug with spaces', () => {
    expect(v.registerSchema.safeParse({ ...valid, tenantSlug: 'my store' }).success).toBe(false);
  });

  it('accepts slug with dashes and numbers', () => {
    expect(v.registerSchema.safeParse({ ...valid, tenantSlug: 'my-store-123' }).success).toBe(true);
  });
});

describe('Transfer Schema Validation', () => {
  const validTransfer = {
    fromId: '550e8400-e29b-41d4-a716-446655440000',
    toId: '550e8400-e29b-41d4-a716-446655440001',
    items: [
      { productId: '550e8400-e29b-41d4-a716-446655440002', quantity: 5 },
    ],
  };

  it('accepts valid transfer', () => {
    expect(v.createTransferSchema.safeParse(validTransfer).success).toBe(true);
  });

  it('rejects empty items array', () => {
    expect(v.createTransferSchema.safeParse({ ...validTransfer, items: [] }).success).toBe(false);
  });

  it('rejects negative quantity', () => {
    const bad = { ...validTransfer, items: [{ productId: '550e8400-e29b-41d4-a716-446655440002', quantity: -1 }] };
    expect(v.createTransferSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects non-UUID productId', () => {
    const bad = { ...validTransfer, items: [{ productId: 'not-a-uuid', quantity: 5 }] };
    expect(v.createTransferSchema.safeParse(bad).success).toBe(false);
  });
});

describe('Product Schema Validation', () => {
  const validProduct = {
    sku: 'ELEC-001',
    name: 'Wireless Headphones',
    costPrice: 5000,
    sellingPrice: 9999,
  };

  it('accepts valid product', () => {
    expect(v.createProductSchema.safeParse(validProduct).success).toBe(true);
  });

  it('rejects zero cost price', () => {
    expect(v.createProductSchema.safeParse({ ...validProduct, costPrice: 0 }).success).toBe(false);
  });

  it('rejects negative selling price', () => {
    expect(v.createProductSchema.safeParse({ ...validProduct, sellingPrice: -1 }).success).toBe(false);
  });

  it('accepts optional description', () => {
    expect(v.createProductSchema.safeParse({ ...validProduct, description: 'Great headphones' }).success).toBe(true);
  });

  it('uses default reorderPoint of 10', () => {
    const result = v.createProductSchema.safeParse(validProduct);
    expect(result.data.reorderPoint).toBe(10);
  });
});