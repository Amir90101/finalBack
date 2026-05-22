// src/validators/index.js
const { z } = require('zod');

// ─── Auth ─────────────────────────────────────────────────────────────────────

exports.registerSchema = z.object({
  tenantName: z.string().min(2).max(100),
  tenantSlug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with dashes'),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  organizationPassword: z.string().optional(),
  isUserOnly: z.boolean().optional(),
});

exports.registerUserSchema = z.object({
  tenantSlug: z.string().min(2).max(50),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
});

exports.loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  tenantSlug: z.string().min(2),
});

exports.refreshSchema = z.object({
  refreshToken: z.string().uuid(),
});

exports.forgotPasswordSchema = z.object({
  email: z.string().email(),
  tenantSlug: z.string().min(2),
});

exports.resetPasswordSchema = z.object({
  token: z.string().min(20),
  newPassword: z.string().min(8).max(128),
});

// ─── Products ─────────────────────────────────────────────────────────────────

exports.createProductSchema = z.object({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  unit: z.string().default('pcs'),
  categoryId: z.string().uuid().optional(),
  costPrice: z.number().positive(),
  sellingPrice: z.number().positive(),
  reorderPoint: z.number().int().nonnegative().default(10),
  reorderQty: z.number().int().positive().default(50),
  leadTimeDays: z.number().int().nonnegative().default(7),
});

exports.updateProductSchema = exports.createProductSchema.partial();

// ─── Locations ────────────────────────────────────────────────────────────────

exports.createLocationSchema = z.object({
  name: z.string().min(1).max(100),
  address: z.string().optional(),
  type: z.enum(['WAREHOUSE', 'STORE', 'OUTLET', 'VIRTUAL']).optional(),
});

// ─── Inventory ────────────────────────────────────────────────────────────────

exports.adjustInventorySchema = z.object({
  locationId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int(),
  reason: z.string().optional(),
});

exports.recordSaleSchema = z.object({
  locationId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
});

// ─── Transfers ────────────────────────────────────────────────────────────────

exports.createTransferSchema = z.object({
  fromId: z.string().uuid(),
  toId: z.string().uuid(),
  notes: z.string().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().positive(),
  })).min(1),
});

// ─── Suppliers ────────────────────────────────────────────────────────────────

exports.createSupplierSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().optional(),
  phone: z.string().optional(),
});

exports.supplierProductSchema = z.object({
  productId: z.string().uuid(),
  unitCost: z.number().positive(),
  moq: z.number().int().positive().default(1),
});

// ─── Users ────────────────────────────────────────────────────────────────────

exports.inviteUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['MANAGER', 'USER']),
});

exports.updateUserSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  role: z.enum(['MANAGER', 'USER', 'TENANT_ADMIN']).optional(),
  isActive: z.boolean().optional(),
});