const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const PORT = 3000;
const serverScript = path.join(__dirname, 'src', 'server.js');

console.log('--- Starting Automated Test ---');

// 1. Clean previous database if exists to ensure clean run
const dbPath = path.resolve(__dirname, 'data', 'database.sqlite');
if (fs.existsSync(dbPath)) {
  console.log(`Cleaning previous database at: ${dbPath}`);
  fs.unlinkSync(dbPath);
}

// 2. Start server as a child process
const server = spawn('node', [serverScript], {
  env: { ...process.env, PORT, NODE_ENV: 'test', DATABASE_PATH: 'data/database.sqlite' },
  stdio: 'pipe'
});

server.stdout.on('data', (data) => {
  console.log(`[Server Stdout]: ${data.toString().trim()}`);
});

server.stderr.on('data', (data) => {
  console.error(`[Server Stderr]: ${data.toString().trim()}`);
});

// Helper for delay
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runTests() {
  // Give the server a moment to start up
  await sleep(1500);

  try {
    console.log('\n--- Test Case 1: Valid Event Trigger ---');
    const response = await fetch(`http://127.0.0.1:${PORT}/api/v1/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: 'order_placed',
        recipient: 'user@example.com',
        data: {
          order_id: 101
        }
      })
    });

    console.log(`Response Status: ${response.status} (Expected: 202)`);
    const body = await response.json();
    console.log('Response Body:', JSON.stringify(body, null, 2));

    // Assert immediate response structure
    if (response.status !== 202) throw new Error(`Expected 202, got ${response.status}`);
    if (body.message !== 'Event accepted for processing') throw new Error('Incorrect message');
    if (!body.tracking_id) throw new Error('Missing tracking_id');
    if (!body.notification_id) throw new Error('Missing notification_id');
    if (body.status !== 'pending') throw new Error(`Expected pending, got ${body.status}`);

    console.log('Test Case 1 Passed!');

    console.log('\n--- Test Case 2: Validation Failure (Missing fields) ---');
    const responseBad = await fetch(`http://127.0.0.1:${PORT}/api/v1/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: 'order_placed'
        // recipient is missing
      })
    });

    console.log(`Response Status: ${responseBad.status} (Expected: 400)`);
    const bodyBad = await responseBad.json();
    console.log('Response Body:', JSON.stringify(bodyBad, null, 2));

    if (responseBad.status !== 400) throw new Error(`Expected 400, got ${responseBad.status}`);
    if (bodyBad.error !== 'event_type and recipient are required') throw new Error('Incorrect validation message');

    console.log('Test Case 2 Passed!');

    console.log('\n--- Test Case 3: Validation Failure (Invalid JSON syntax) ---');
    // We send an invalid JSON syntax manually
    const responseInvalidJson = await fetch(`http://127.0.0.1:${PORT}/api/v1/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ "event_type": "order_placed", "recipient": "user@example.com", "data": { "order_id": 101 ' // Missing closing bracket
    });

    console.log(`Response Status: ${responseInvalidJson.status} (Expected: 400)`);
    const bodyInvalidJson = await responseInvalidJson.json();
    console.log('Response Body:', JSON.stringify(bodyInvalidJson, null, 2));

    if (responseInvalidJson.status !== 400) throw new Error(`Expected 400, got ${responseInvalidJson.status}`);
    if (bodyInvalidJson.error !== 'Invalid JSON payload') throw new Error('Incorrect invalid JSON message');

    console.log('Test Case 3 Passed!');

    // 3. Wait for background processing to finish (delay is 500ms - 1000ms, wait 2000ms to be safe)
    console.log('\nWaiting 2 seconds for background worker to process notification...');
    await sleep(2000);

    // 4. Query Database directly to verify status updates
    console.log('\n--- Database Verification ---');
    const Database = require('better-sqlite3');
    const db = new Database(dbPath);
    
    const events = db.prepare('SELECT * FROM events').all();
    console.log('Events in DB:', JSON.stringify(events, null, 2));
    if (events.length !== 1) throw new Error(`Expected 1 event, got ${events.length}`);

    const notifications = db.prepare('SELECT * FROM notifications').all();
    console.log('Notifications in DB:', JSON.stringify(notifications, null, 2));
    if (notifications.length !== 1) throw new Error(`Expected 1 notification, got ${notifications.length}`);
    
    const notif = notifications[0];
    console.log(`Notification status in database: ${notif.status}`);
    console.log(`Notification retry count in database: ${notif.retry_count}`);

    if (notif.status === 'completed') {
      console.log('Database Verification Passed: Notification completed successfully!');
    } else if (notif.status === 'failed') {
      console.log(`Database Verification Passed: Notification marked failed after ${notif.retry_count} retries (expected outcome since 10% simulation failure exists).`);
    } else {
      throw new Error(`Invalid status in database: ${notif.status}`);
    }

    db.close();
    console.log('\nAll Automated Tests Completed Successfully! 🎉');
  } catch (error) {
    console.error('\n❌ Test Failed:', error.message);
    process.exitCode = 1;
  } finally {
    // Kill the server
    console.log('Shutting down server...');
    server.kill('SIGINT');
  }
}

runTests();
