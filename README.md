# Event-Driven Notification Dispatcher

A lightweight, asynchronous, and robust event-driven notification system built using **Node.js**, **Express.js**, and **SQLite**. 

The system exposes an API endpoint to ingest events (e.g., `order_placed`), persists them to a database, creates pending notification tasks, queues them in an internal memory queue, immediately returns an HTTP `202 Accepted` tracking response to the client, and processes the notifications asynchronously in the background.

---

## Architecture Diagram

The system employs a decoupled, asynchronous queue architecture. Below is the workflow diagram illustrating both the synchronous HTTP path and the asynchronous background processing thread:

![Architecture Diagram](architecture-diagram.png)

---

## Tech Stack Used

- **Runtime**: Node.js (v22+)
- **Backend Framework**: Express.js (v4.21.2)
- **Database Engine**: SQLite
- **SQLite Driver**: `better-sqlite3` (v11.8.0) - Chosen for its high performance, synchronous API (preventing nested callbacks in DB operations), and robustness.
- **Environment Management**: `dotenv` (v16.4.5)

---

## Key Features

1. **Transaction Safety**: Events and notifications are created within a single database transaction. If creating a notification fails, the event is rolled back.
2. **Immediate Decoupled Response**: The API validates and enqueues the notification in-memory, returning a `202 Accepted` response in **under 5ms**.
3. **Crash Recovery (Resilience)**: On server startup, the queue worker queries the SQLite database for any notifications with `pending` status and automatically enqueues them. This ensures no notifications are lost if the server unexpectedly restarts.
4. **Retry Mechanism**: If a notification fails to send (simulated at a 10% rate), the worker increments the `retry_count` in the database. It retries the notification up to **3 times** before marking its status as `failed` in the database.
5. **Graceful Shutdown**: Listens to `SIGTERM` and `SIGINT` to close the database connection cleanly and prevent SQLite file corruption.

---

## How to Install Dependencies

1. Clone or navigate to the project directory:
   ```bash
   cd C:/Users/A subash/.gemini/antigravity/scratch/event-driven-dispatcher
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

---

## How to Set Up the SQLite Database

The database is self-initializing. On server startup, the application:
1. Checks for the database directory and file (`data/database.sqlite` by default). Creates it if it doesn't exist.
2. Reads the schema from `src/db/schema.sql`.
3. Runs the schema definitions to create the `events` and `notifications` tables if they do not exist.

You do **not** need to run any manual migration or setup scripts.

---

## How to Run the Application

### Development Mode (with Nodemon)
To run the server with hot-reloading:
```bash
npm run dev
```

### Production Mode
To run the server normally:
```bash
npm start
```

Once started, the server will log configuration details and listen on `http://localhost:3000`.

---

## API Endpoint Details

### Trigger Event

- **Endpoint**: `POST /api/v1/events`
- **Headers**: `Content-Type: application/json`
- **Description**: Accept a business event for processing and queue a notification task.

#### Sample Request Body
```json
{
  "event_type": "order_placed",
  "recipient": "user@example.com",
  "data": {
    "order_id": 101
  }
}
```

#### Sample Response Body (`202 Accepted`)
```json
{
  "message": "Event accepted for processing",
  "tracking_id": 1,
  "notification_id": 1,
  "status": "pending"
}
```

#### Sample Bad Request Response (`400 Bad Request`)
If `event_type` or `recipient` is missing:
```json
{
  "error": "event_type and recipient are required"
}
```

If the JSON syntax is invalid:
```json
{
  "error": "Invalid JSON payload"
}
```

#### Sample Server Error Response (`500 Internal Server Error`)
```json
{
  "error": "Internal server error"
}
```

---

## How the Asynchronous Queue Works

The asynchronous processing flow operates as follows:
1. **Queue Structure**: Designed using a custom JavaScript class `QueueWorker` in `src/services/queueWorker.js`, which encapsulates an in-memory Array queue.
2. **Ingress and Decoupling**: When the Express controller receives a request, it calls `eventService.createEvent`. Within a SQLite transaction:
   - An entry is inserted into the `events` table.
   - An entry is inserted into the `notifications` table with status `pending`.
   - The notification record is passed to `queueWorker.enqueue(notification)`.
   - The queue worker adds the task to its in-memory queue array and triggers `processNext()`.
3. **Execution Decoupling**: The controller returns the `202 Accepted` response to the client immediately, without awaiting the background processing of the queue.
4. **Sequential Processing Loop**: The queue worker checks if it is already processing a task. If not, it shifts the first task off the queue and begins processing.
5. **Simulated Notification Dispatch**:
   - The worker waits for a random delay between `500ms` and `1000ms` using `setTimeout`.
   - A random roll simulates a **10% failure rate** (`Math.random() < 0.1`).
6. **Result Resolution**:
   - **Success**: The worker updates the notification status to `completed` in the database.
   - **Failure**: The worker increments the `retry_count` in the database. If `retry_count < 3`, the worker re-enqueues the task to try again. If it reaches `3` attempts, it marks the status as `failed` in the database.
7. **Loop Continuation**: The worker continues processing the next task in the queue using `setImmediate` to yield back to the Node.js event loop.

---

## Assumptions and Limitations

1. **In-Memory Queue Storage**: The queue is stored in memory. In the event of a system crash, active queue items in memory are lost. To mitigate this, **Crash Recovery** has been implemented: upon restart, the server scans the database for any notifications with a `pending` status and re-queues them.
2. **Sequential Queue Execution**: The worker processes tasks sequentially. While this is simple and prevents SQLite lock contention, it can cause processing delay under heavy loads.
3. **Hardcoded Channel**: As requested, the default notification channel is hardcoded to `email`.
4. **Simulated API**: There is no actual SMTP server or SMS gateway attached. The dispatcher only simulates the behavior of an external gateway.

## Output Screenshots

### API Test (POST /api/v1/events)

![Postman Success](outputs/working-postman-success.jpeg)

### Render Deployment

![Render Deployment](outputs/working-render-deployment.jpeg)

### Live Deployment

![Live Endpoint](outputs/working-live-endpoint.jpeg)
