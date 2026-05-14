// prisma/seed.js
// Run: npm run db:seed
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'bazaar-demo' },
    update: {},
    create: { name: 'Bazaar Demo Store', slug: 'bazaar-demo', plan: 'pro' },
  });

  // Create admin user
  const passwordHash = await bcrypt.hash('Admin1234!', 12);
  const admin = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: 'admin@demo.com' } },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'admin@demo.com',
      passwordHash,
      firstName: 'Alice',
      lastName: 'Admin',
      role: 'TENANT_ADMIN',
      isVerified: true,
    },
  });

  const manager = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: 'manager@demo.com' } },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'manager@demo.com',
      passwordHash,
      firstName: 'Bob',
      lastName: 'Manager',
      role: 'MANAGER',
      isVerified: true,
    },
  });

  // Create locations
  const loc1 = await prisma.location.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Main Store - Downtown' } },
    update: {},
    create: { tenantId: tenant.id, name: 'Main Store - Downtown', address: '123 Bazaar St, Almaty' },
  });

  const loc2 = await prisma.location.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Branch - Medeu' } },
    update: {},
    create: { tenantId: tenant.id, name: 'Branch - Medeu', address: '456 Medeu Ave, Almaty' },
  });

  // Create categories
  const cat1 = await prisma.category.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Electronics' } },
    update: {},
    create: { tenantId: tenant.id, name: 'Electronics' },
  });

  const cat2 = await prisma.category.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Clothing' } },
    update: {},
    create: { tenantId: tenant.id, name: 'Clothing' },
  });

  // Create products
  const products = [
    { sku: 'ELEC-001', name: 'Wireless Headphones', categoryId: cat1.id, costPrice: 5000, sellingPrice: 9999, reorderPoint: 5, reorderQty: 20 },
    { sku: 'ELEC-002', name: 'USB-C Charging Cable', categoryId: cat1.id, costPrice: 500, sellingPrice: 1500, reorderPoint: 20, reorderQty: 100 },
    { sku: 'CLTH-001', name: 'Cotton T-Shirt (L)', categoryId: cat2.id, costPrice: 1200, sellingPrice: 2500, reorderPoint: 10, reorderQty: 50 },
    { sku: 'CLTH-002', name: 'Denim Jeans (32)', categoryId: cat2.id, costPrice: 4500, sellingPrice: 8000, reorderPoint: 5, reorderQty: 25 },
  ];

  const createdProducts = [];
  for (const p of products) {
    const prod = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: tenant.id, sku: p.sku } },
      update: {},
      create: { tenantId: tenant.id, ...p },
    });
    createdProducts.push(prod);
  }

  // Create inventory at each location
  for (const product of createdProducts) {
    await prisma.inventory.upsert({
      where: { productId_locationId: { productId: product.id, locationId: loc1.id } },
      update: {},
      create: { productId: product.id, locationId: loc1.id, quantity: 50, currentPrice: product.sellingPrice, lastRestockedAt: new Date() },
    });
    await prisma.inventory.upsert({
      where: { productId_locationId: { productId: product.id, locationId: loc2.id } },
      update: {},
      create: { productId: product.id, locationId: loc2.id, quantity: 20, currentPrice: product.sellingPrice, lastRestockedAt: new Date() },
    });
  }

  // Create supplier
  const supplier = await prisma.supplier.upsert({
    where: { id: 'seed-supplier-1' },
    update: {},
    create: { id: 'seed-supplier-1', tenantId: tenant.id, name: 'AlmaSupply Co.', email: 'orders@almasupply.kz' },
  });

  // Add supplier products
  for (const product of createdProducts) {
    await prisma.supplierProduct.upsert({
      where: { supplierId_productId: { supplierId: supplier.id, productId: product.id } },
      update: {},
      create: { supplierId: supplier.id, productId: product.id, unitCost: product.costPrice, moq: 10 },
    });
  }

  // Add some historical sales data (for forecasting)
  const now = new Date();
  for (const product of createdProducts) {
    for (let i = 0; i < 30; i++) {
      const soldAt = new Date(now - i * 24 * 60 * 60 * 1000);
      await prisma.salesRecord.create({
        data: { productId: product.id, locationId: loc1.id, quantity: Math.ceil(Math.random() * 5), soldAt },
      });
    }
  }

  console.log('✅ Seed complete!');
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Test credentials:');
  console.log('  Tenant Slug : bazaar-demo');
  console.log('  Admin       : admin@demo.com  / Admin1234!');
  console.log('  Manager     : manager@demo.com / Admin1234!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());