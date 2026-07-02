const db = require('../db/database');
const { createNotification } = require('./notificationService');

/**
 * Persists a business event and triggers the associated notification workflow
 * @param {string} event_type - The type of business event (e.g., 'order_placed')
 * @param {string} recipient - The target recipient email
 * @param {Object} data - The custom payload data associated with the event
 * @returns {Object} An object containing the tracking_id and notification details
 */
function createEvent(event_type, recipient, data) {
  const payload = JSON.stringify(data || {});

  // Run the db operations in a transaction for reliability and speed
  const processEventAndNotification = db.transaction(() => {
    // 1. Save event in the events table
    const eventStmt = db.prepare(`
      INSERT INTO events (event_type, payload)
      VALUES (?, ?)
    `);
    const eventInfo = eventStmt.run(event_type, payload);
    const event_id = Number(eventInfo.lastInsertRowid);

    // 2. Create notification record and queue it
    const notification = createNotification(event_id, recipient, 'email');

    return {
      tracking_id: event_id,
      notification_id: notification.id,
      status: notification.status
    };
  });

  try {
    return processEventAndNotification();
  } catch (err) {
    console.error(`[EventService] Error executing event creation transaction:`, err);
    throw err;
  }
}

module.exports = {
  createEvent
};
