const express = require('express');
const eventRoutes = require('./routes/eventRoutes');

const app = express();

// Parse JSON request bodies
app.use(express.json());

// Gracefully handle JSON parsing errors (Invalid JSON payload)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('[App] SyntaxError: Invalid JSON payload received.');
    return res.status(400).json({
      error: "Invalid JSON payload"
    });
  }
  next();
});

// Health/Home Route
app.get("/", (req, res) => {
  res.json({
    status: "OK",
    message: "Event-Driven Notification Dispatcher API is running 🚀"
  });
});

// Register api v1 routes
app.use('/api/v1', eventRoutes);

// Catch-all route for unmatched paths
app.use((req, res) => {
  res.status(404).json({ error: "Not Found" });
});

// Global unhandled error middleware
app.use((err, req, res, next) => {
  console.error('[App] Unhandled Server Error:', err);
  res.status(500).json({
    error: "Internal server error"
  });
});

module.exports = app;
