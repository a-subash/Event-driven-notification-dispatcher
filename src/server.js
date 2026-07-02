require('dotenv').config();
const app = require('./app');
const db = require('./db/database');
const queueWorker = require('./services/queueWorker');

const PORT = process.env.PORT || 3000;

// Initialize queue worker and load any pending items left in DB from previous run
queueWorker.startup();

// Bind port and start listening
const server = app.listen(PORT, () => {
  console.log(`==========================================================`);
  console.log(`  🚀 Event-Driven Notification Dispatcher Server running  `);
  console.log(`  🔊 Listening on: http://localhost:${PORT}                `);
  console.log(`  🛠️  Environment:  ${process.env.NODE_ENV || 'development'}           `);
  console.log(`  📂 Database Path: ${process.env.DATABASE_PATH || 'data/database.sqlite'}`);
  console.log(`==========================================================`);
});

// Handle graceful shutdown signals
const gracefulShutdown = (signal) => {
  console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
  
  server.close(() => {
    console.log('[Server] HTTP server closed.');
    
    try {
      db.close();
      console.log('[Server] SQLite database connection closed.');
    } catch (err) {
      console.error('[Server] Error closing database connection:', err);
    }
    
    console.log('[Server] Shutdown complete.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
