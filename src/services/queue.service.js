// // src/services/queue.service.js
// const { Queue } = require('bullmq');
// const { getRedis } = require('../utils/redis');

// let emailQueue;
// let inventoryQueue;

// function getEmailQueue() {
//   if (!emailQueue) {
//     emailQueue = new Queue('emails', {
//       connection: getRedis(),
//       defaultJobOptions: {
//         attempts: 3,
//         backoff: { type: 'exponential', delay: 5000 },
//         removeOnComplete: 100,
//         removeOnFail: 50,
//       },
//     });
//   }
//   return emailQueue;
// }

// function getInventoryQueue() {
//   if (!inventoryQueue) {
//     inventoryQueue = new Queue('inventory', {
//       connection: getRedis(),
//       defaultJobOptions: {
//         attempts: 2,
//         backoff: { type: 'fixed', delay: 3000 },
//         removeOnComplete: 50,
//         removeOnFail: 50,
//       },
//     });
//   }
//   return inventoryQueue;
// }

// // ─── Job dispatchers ──────────────────────────────────────────────────────────

// async function dispatchEmail(type, payload) {
//   return getEmailQueue().add(type, payload);
// }

// async function dispatchInventoryJob(type, payload) {
//   return getInventoryQueue().add(type, payload);
// }

// module.exports = { getEmailQueue, getInventoryQueue, dispatchEmail, dispatchInventoryJob };
module.exports = {};