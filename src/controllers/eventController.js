const eventService = require('../services/eventService');

/**
 * Controller to handle incoming event requests
 */
function createEvent(req, res) {
  try {
    const { event_type, recipient, data } = req.body;

    // Validate request parameters (must have event_type and recipient)
    if (!event_type || !recipient) {
      return res.status(400).json({
        error: "event_type and recipient are required"
      });
    }

    // Call eventService to save to database and queue background task
    const result = eventService.createEvent(event_type, recipient, data);

    // Return 202 Accepted immediately with tracking details
    return res.status(202).json({
      message: "Event accepted for processing",
      tracking_id: result.tracking_id,
      notification_id: result.notification_id,
      status: result.status
    });
  } catch (err) {
    console.error('[EventController] Error processing event request:', err);
    return res.status(500).json({
      error: "Internal server error"
    });
  }
}

module.exports = {
  createEvent
};
