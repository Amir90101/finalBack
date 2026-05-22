const prisma = require('../utils/prisma');

const getInventory = async (tenantId, query = {}) => {
  const page = Number(query.page || 1);
  const pageSize = Number(query.pageSize || 20);

  const skip = (page - 1) * pageSize;

  const where = {
    product: {
      tenantId,
    },

    ...(query.locationId && {
      locationId: query.locationId,
    }),

    ...(query.productId && {
      productId: query.productId,
    }),
  };

  const [items, total] = await prisma.$transaction([
    prisma.inventory.findMany({
      where,

      include: {
        product: true,
        location: true,
      },

      skip,
      take: pageSize,

      orderBy: {
        createdAt: 'desc',
      },
    }),

    prisma.inventory.count({
      where,
    }),
  ]);

  return {
    items,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };
};

const getInventoryItem = async (tenantId, id) => {
  const item = await prisma.inventory.findFirst({
    where: {
      id,

      product: {
        tenantId,
      },
    },

    include: {
      product: true,
      location: true,
    },
  });

  if (!item) {
    throw {
      code: 'NOT_FOUND',
      message: 'Inventory item not found',
    };
  }

  return item;
};

const createInventory = async (tenantId, data) => {
  const product = await prisma.product.findFirst({
    where: {
      id: data.productId,
      tenantId,
    },
  });

  if (!product) {
    throw {
      code: 'NOT_FOUND',
      message: 'Product not found',
    };
  }

  const location = await prisma.location.findFirst({
    where: {
      id: data.locationId,
      tenantId,
    },
  });

  if (!location) {
    throw {
      code: 'NOT_FOUND',
      message: 'Location not found',
    };
  }

  const exists = await prisma.inventory.findFirst({
    where: {
      productId: data.productId,
      locationId: data.locationId,
    },
  });

  if (exists) {
    throw {
      code: 'BAD_REQUEST',
      message: 'Inventory already exists for this product and location',
    };
  }

  return prisma.inventory.create({
    data: {
      productId: data.productId,
      locationId: data.locationId,
      quantity: Number(data.quantity || 0),
      currentPrice: Number(data.currentPrice || 0),
      lastRestockedAt: new Date(),
    },

    include: {
      product: true,
      location: true,
    },
  });
};

const updateInventory = async (tenantId, id, data) => {
  const existing = await prisma.inventory.findFirst({
    where: {
      id,

      product: {
        tenantId,
      },
    },
  });

  if (!existing) {
    throw {
      code: 'NOT_FOUND',
      message: 'Inventory item not found',
    };
  }

  return prisma.inventory.update({
    where: {
      id,
    },

    data: {
      ...(data.quantity !== undefined && {
        quantity: Number(data.quantity),
      }),

      ...(data.currentPrice !== undefined && {
        currentPrice: Number(data.currentPrice),
      }),

      ...(data.lastRestockedAt && {
        lastRestockedAt: new Date(data.lastRestockedAt),
      }),
    },

    include: {
      product: true,
      location: true,
    },
  });
};

const deleteInventory = async (tenantId, id) => {
  const existing = await prisma.inventory.findFirst({
    where: {
      id,

      product: {
        tenantId,
      },
    },
  });

  if (!existing) {
    throw {
      code: 'NOT_FOUND',
      message: 'Inventory item not found',
    };
  }

  await prisma.inventory.delete({
    where: {
      id,
    },
  });

  return {
    success: true,
  };
};

/**
 * Create a stock transfer (deducts from source immediately, sets status PENDING)
 */
const createTransfer = async (tenantId, userId, data) => {
  const { fromId, toId, notes, items } = data;

  // Verify both locations belong to tenant
  const [fromLoc, toLoc] = await Promise.all([
    prisma.location.findFirst({ where: { id: fromId, tenantId } }),
    prisma.location.findFirst({ where: { id: toId, tenantId } }),
  ]);
  if (!fromLoc) throw { code: 'NOT_FOUND', message: 'Source location not found' };
  if (!toLoc) throw { code: 'NOT_FOUND', message: 'Destination location not found' };

  return prisma.$transaction(async (tx) => {
    // Check and deduct stock from source for each item
    for (const item of items) {
      const inv = await tx.inventory.findUnique({
        where: { productId_locationId: { productId: item.productId, locationId: fromId } },
      });
      if (!inv) throw { code: 'NOT_FOUND', message: `No inventory for product ${item.productId} at source location` };
      if (inv.quantity < item.quantity) throw { code: 'BAD_REQUEST', message: `Insufficient stock for product ${item.productId}` };

      await tx.inventory.update({
        where: { productId_locationId: { productId: item.productId, locationId: fromId } },
        data: { quantity: { decrement: item.quantity } },
      });
    }

    // Create transfer record
    const transfer = await tx.stockTransfer.create({
      data: {
        from: { connect: { id: fromId } },
        to: { connect: { id: toId } },
        createdBy: { connect: { id: userId } },
        status: 'PENDING',
        notes,
        items: {
          create: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        },
      },
      include: {
        from: true,
        to: true,
        items: { include: { product: true } },
        createdBy: { select: { firstName: true, lastName: true } },
      },
    });

    return transfer;
  });
};

/**
 * Complete a transfer (adds stock to destination)
 */
const completeTransfer = async (tenantId, transferId, userId) => {
  const transfer = await prisma.stockTransfer.findFirst({
    where: { id: transferId, from: { tenantId } },
    include: { items: true },
  });
  if (!transfer) throw { code: 'NOT_FOUND', message: 'Transfer not found' };
  if (transfer.status !== 'PENDING') throw { code: 'BAD_REQUEST', message: `Cannot complete a transfer with status: ${transfer.status}` };

  return prisma.$transaction(async (tx) => {
    // Add stock to destination
    for (const item of transfer.items) {
      await tx.inventory.upsert({
        where: { productId_locationId: { productId: item.productId, locationId: transfer.toId } },
        update: { quantity: { increment: item.quantity }, lastRestockedAt: new Date() },
        create: { productId: item.productId, locationId: transfer.toId, quantity: item.quantity, currentPrice: 0, lastRestockedAt: new Date() },
      });
    }

    return tx.stockTransfer.update({
      where: { id: transferId },
      data: { status: 'COMPLETED' },
      include: { from: true, to: true, items: { include: { product: true } } },
    });
  });
};

/**
 * Cancel a transfer (restores stock to source)
 */
const cancelTransfer = async (tenantId, transferId) => {
  const transfer = await prisma.stockTransfer.findFirst({
    where: { id: transferId, from: { tenantId } },
    include: { items: true },
  });
  if (!transfer) throw { code: 'NOT_FOUND', message: 'Transfer not found' };
  if (transfer.status !== 'PENDING') throw { code: 'BAD_REQUEST', message: `Cannot cancel a transfer with status: ${transfer.status}` };

  return prisma.$transaction(async (tx) => {
    // Restore stock to source
    for (const item of transfer.items) {
      await tx.inventory.update({
        where: { productId_locationId: { productId: item.productId, locationId: transfer.fromId } },
        data: { quantity: { increment: item.quantity } },
      });
    }

    return tx.stockTransfer.update({
      where: { id: transferId },
      data: { status: 'CANCELLED' },
      include: { from: true, to: true, items: { include: { product: true } } },
    });
  });
};

module.exports = {
  getInventory,
  getInventoryItem,
  createInventory,
  updateInventory,
  deleteInventory,
  createTransfer,
  completeTransfer,
  cancelTransfer,
};