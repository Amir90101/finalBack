// src/workers/index.js
// Run this process separately: npm run worker
require('dotenv').config();
const { Worker, QueueEvents } = require('bullmq');
const { getRedis } = require('../utils/redis');
const { sendEmail } = require('../services/email.service');
const { deadStockDecay, generateReorderSuggestions } = require('./jobs/inventory.jobs');
const logger = require('../utils/logger');
const cron = require('node-cron');

// ─── Email Worker ─────────────────────────────────────────────────────────────

const emailWorker = new Worker('emails', async (job) => {
  logger.info(`Processing email job: ${job.name} (${job.id})`);
  const { to, subject, html } = job.data;
  await sendEmail({ to, subject, html });
  logger.info(`Email sent: ${job.name} → ${to}`);
}, {
  connection: getRedis(),
  concurrency: 5,
});

emailWorker.on('completed', (job) => logger.info(`Email job ${job.id} completed`));
emailWorker.on('failed', (job, err) => logger.error(`Email job ${job.id} failed: ${err.message}`));

// ─── Inventory Worker ─────────────────────────────────────────────────────────

const inventoryWorker = new Worker('inventory', async (job) => {
  logger.info(`Processing inventory job: ${job.name} (${job.id})`);
  switch (job.name) {
    case 'dead-stock-decay':
      return await deadStockDecay(job.data);
    case 'generate-reorders':
      return await generateReorderSuggestions(job.data);
    default:
      logger.warn(`Unknown inventory job: ${job.name}`);
  }
}, {
  connection: getRedis(),
  concurrency: 2,
});

inventoryWorker.on('completed', (job) => logger.info(`Inventory job ${job.id} completed`));
inventoryWorker.on('failed', (job, err) => logger.error(`Inventory job ${job.id} failed: ${err.message}`));

// ─── Cron Schedules ───────────────────────────────────────────────────────────

const { getInventoryQueue } = require('../services/queue.service');

// Dead stock decay — runs every day at 02:00 AM
// Decays prices 10% every 3 days for items with no movement in 30+ days
cron.schedule('0 2 * * *', async () => {
  logger.info('Cron: Triggering dead-stock-decay job');
  await getInventoryQueue().add('dead-stock-decay', {});
});

// Reorder suggestion generation — runs every day at 06:00 AM
cron.schedule('0 6 * * *', async () => {
  logger.info('Cron: Triggering generate-reorders job');
  await getInventoryQueue().add('generate-reorders', {});
});

logger.info('✅ Workers started. Cron jobs scheduled.');
logger.info('   Dead-stock decay: daily at 02:00');
logger.info('   Reorder generation: daily at 06:00');

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Shutting down workers...');
  await emailWorker.close();
  await inventoryWorker.close();
  process.exit(0);
});