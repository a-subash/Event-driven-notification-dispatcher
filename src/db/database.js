const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Load environment variables if they haven't been loaded
require('dotenv').config();

const dbPath = path.resolve(process.cwd(), process.env.DATABASE_PATH || 'data/database.sqlite');
const dbDir = path.dirname(dbPath);

// Ensure the directory for the database file exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Open the SQLite database
const db = new Database(dbPath, { verbose: console.log });

// Enable foreign key support
db.pragma('foreign_keys = ON');

// Execute the schema sql file to initialize tables
try {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);
  console.log('Database schema initialized successfully.');
} catch (err) {
  console.error('Failed to initialize database schema:', err);
  throw err;
}

module.exports = db;
