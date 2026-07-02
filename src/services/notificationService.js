const db = require('../db/database');
const queueWorker = require('./queueWorker');

/**
 * Creates a notification record in the database and queues it for background delivery
 * @param {number} eventId - The ID of the parent event
 * @param {string} recipient - The recipient contact info (email)
 * @param {string} channel - The delivery channel (default: 'email')
 * @returns {Object} The created notification database record
 */
function createNotification(eventId, recipient, channel = 'email') {
  const status = 'pending';
  const retry_count = 0;

  try {
    const stmt = db.prepare(`
      INSERT INTO notifications (event_id, recipient, channel, status, retry_count)
      VALUES (?, ?, ?, ?, ?)
    `);
    const info = stmt.run(eventId, recipient, channel, status, retry_count);
    const notification_id = Number(info.lastInsertRowid);

    const notification = {
      id: notification_id,
      event_id: eventId,
      recipient,
      channel,
      status,
      retry_count
    };

    // Push the notification task into the background worker queue
    queueWorker.enqueue(notification);

    return notification;
  } catch (err) {
    console.error(`[NotificationService] Error creating notification for event ${eventId}:`, err);
    throw err;
  }
}

module.exports = {
  createNotification
};
