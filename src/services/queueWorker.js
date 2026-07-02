const db = require('../db/database');

class QueueWorker {
  constructor() {
    this.queue = [];
    this.processing = false;
    this.maxRetries = 3;
  }

  /**
   * Push a notification task to the queue
   * @param {Object} notification - The notification record from the database
   */
  enqueue(notification) {
    this.queue.push(notification);
    console.log(`[QueueWorker] Enqueued notification ID: ${notification.id} for recipient: ${notification.recipient}`);
    this.processNext();
  }

  /**
   * Process the next task in the queue
   */
  async processNext() {
    if (this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;
    const notification = this.queue.shift();

    try {
      await this.processNotification(notification);
    } catch (err) {
      console.error(`[QueueWorker] Critical error processing notification ${notification.id}:`, err);
    } finally {
      this.processing = false;
      // Process the next task asynchronously
      setImmediate(() => this.processNext());
    }
  }

  /**
   * Simulates sending a notification and updates the database
   * @param {Object} notification - The notification to process
   */
  processNotification(notification) {
    return new Promise((resolve) => {
      // Simulate sending delay between 500ms and 1000ms
      const delay = Math.floor(Math.random() * 501) + 500;

      setTimeout(() => {
        // Simulate a 10% failure rate
        const success = Math.random() >= 0.1;

        if (success) {
          console.log(`[QueueWorker] Successfully sent notification ${notification.id} to ${notification.recipient}`);
          
          try {
            const stmt = db.prepare('UPDATE notifications SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
            stmt.run('completed', notification.id);
            resolve(true);
          } catch (dbErr) {
            console.error(`[QueueWorker] Failed to update notification ${notification.id} to completed:`, dbErr);
            resolve(false);
          }
        } else {
          const newRetryCount = notification.retry_count + 1;
          console.warn(`[QueueWorker] Failed to send notification ${notification.id} to ${notification.recipient}. Failure simulated (Attempt ${newRetryCount}).`);

          try {
            if (newRetryCount < this.maxRetries) {
              // Increment retry count and keep it pending for another attempt
              const stmt = db.prepare('UPDATE notifications SET retry_count = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
              stmt.run(newRetryCount, notification.id);
              
              // Re-enqueue the notification task with updated retry count
              this.enqueue({
                ...notification,
                retry_count: newRetryCount
              });
            } else {
              // Reached max retries, mark as failed
              console.error(`[QueueWorker] Notification ${notification.id} reached max retries (${this.maxRetries}). Marking as failed.`);
              const stmt = db.prepare('UPDATE notifications SET status = ?, retry_count = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
              stmt.run('failed', newRetryCount, notification.id);
            }
            resolve(false);
          } catch (dbErr) {
            console.error(`[QueueWorker] Failed to update status for failed notification ${notification.id}:`, dbErr);
            resolve(false);
          }
        }
      }, delay);
    });
  }

  /**
   * Load any pending notifications from the database on startup to recover from server crashes
   */
  startup() {
    console.log('[QueueWorker] Starting background queue worker...');
    try {
      const stmt = db.prepare("SELECT * FROM notifications WHERE status = 'pending'");
      const pendingNotifications = stmt.all();
      
      if (pendingNotifications.length > 0) {
        console.log(`[QueueWorker] Found ${pendingNotifications.length} pending notifications in database. Resuming queue...`);
        for (const notification of pendingNotifications) {
          this.enqueue(notification);
        }
      } else {
        console.log('[QueueWorker] No pending notifications found in database.');
      }
    } catch (err) {
      console.error('[QueueWorker] Error loading pending notifications during startup:', err);
    }
  }
}

const worker = new QueueWorker();
module.exports = worker;
