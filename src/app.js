// src/app.js
require('dotenv').config();
console.log('[BOOT] dotenv loaded');

const express = require('express');
console.log('[BOOT] express required');

const helmet = require('helmet');
console.log('[BOOT] helmet required');

const cors = require('cors');
console.log('[BOOT] cors required');

const path = require('path');
const YAML = require('yaml');
console.log('[BOOT] yaml required');

const fs = require('fs');
const swaggerUi = require('swagger-ui-express');
console.log('[BOOT] swagger-ui required');

const { globalLimiter } = require('./middleware/rateLimiter');
console.log('[BOOT] rateLimiter required');

const errorHandler = require('./middleware/errorHandler');
console.log('[BOOT] errorHandler required');

const logger = require('./utils/logger');
console.log('[BOOT] logger required');

// Routes
const authRoutes = require('./routes/auth.routes');
console.log('[BOOT] auth routes loaded');

const productRoutes = require('./routes/product.routes');
console.log('[BOOT] product routes loaded');

const locationRoutes = require('./routes/location.routes');
console.log('[BOOT] location routes loaded');

const inventoryRoutes = require('./routes/inventory.routes');
console.log('[BOOT] inventory routes loaded');

const transferRoutes = require('./routes/transfer.routes');
console.log('[BOOT] transfer routes loaded');

const supplierRoutes = require('./routes/supplier.routes');
console.log('[BOOT] supplier routes loaded');

const reorderRoutes = require('./routes/reorder.routes');
console.log('[BOOT] reorder routes loaded');

const userRoutes = require('./routes/user.routes');
console.log('[BOOT] user routes loaded');

const adminRoutes = require('./routes/admin.routes');
console.log('[BOOT] admin routes loaded');

const salesRoutes = require('./routes/sales.routes');

const app = express();
console.log('[BOOT] express app initialized');

// Trust one proxy level (Nginx in Docker) so rate-limiter and req.ip work correctly
app.set('trust proxy', 1);

// ─── Security Middleware ──────────────────────────────────────────────────────

console.log('[BOOT] configuring middleware');

app.use(helmet());

app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? [process.env.FRONTEND_URL]
    : ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(globalLimiter);

// ─── Static Files ──────────────────────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/sales', salesRoutes);

// ─── Request Logging ──────────────────────────────────────────────────────────

app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    ua: req.get('User-Agent')?.slice(0, 60),
  });

  next();
});

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get('/health', async (_req, res) => {
  const prisma = require('./utils/prisma');

  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: 'ok',
      db: 'connected',
      ts: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[HEALTH ERROR]', err);

    res.status(503).json({
      status: 'error',
      db: 'disconnected',
    });
  }
});

// ─── API Routes ───────────────────────────────────────────────────────────────

console.log('[BOOT] registering routes');

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/reorders', reorderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);

// ─── Swagger UI ───────────────────────────────────────────────────────────────

console.log('[BOOT] preparing swagger');

const openapiPath = path.join(__dirname, '../openapi.yaml');

if (fs.existsSync(openapiPath)) {
  console.log('[BOOT] openapi.yaml found');

  try {
    console.log('[BOOT] reading openapi.yaml');

    const rawYaml = fs.readFileSync(openapiPath, 'utf8');

    console.log('[BOOT] parsing yaml');

    const swaggerDoc = YAML.parse(rawYaml);

    console.log('[BOOT] mounting swagger ui');

    app.use(
      '/docs',
      swaggerUi.serve,
      swaggerUi.setup(swaggerDoc, {
        customSiteTitle: 'LeanStock API',
      })
    );

    logger.info('Swagger UI available at /docs');
    console.log('[BOOT] swagger ready');
  } catch (err) {
    console.error('[BOOT ERROR] swagger init failed');
    console.error(err);
  }
} else {
  console.log('[BOOT] openapi.yaml not found');
}

// ─── 404 Handler ─────────────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
});

// ─── Error Handler ────────────────────────────────────────────────────────────

app.use(errorHandler);

console.log('[BOOT] app initialized successfully');

module.exports = app;