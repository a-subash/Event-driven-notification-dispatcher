const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');

// Map POST /api/v1/events to the controller method
router.post('/events', eventController.createEvent);

module.exports = router;
