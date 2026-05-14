// src/utils/redis.js
const { Redis } = require('ioredis');
const logger = require('./logger');

let client;

function getRedis() {
  if (!client) {
    client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: null, // required by BullMQ
      enableReadyCheck: false,
    });

    client.on('error', (err) => logger.error('Redis error:', err));
    client.on('connect', () => logger.info('Redis connected'));
  }
  return client;
}

module.exports = { getRedis };