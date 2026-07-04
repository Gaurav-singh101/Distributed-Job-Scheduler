# API Documentation

The Distributed Job Scheduler platform exposes RESTful endpoints for tenant, queue, job, worker, and metrics operations.

All API routes require authentication via a Firebase ID Token passed as a Bearer token in the `Authorization` header.

```http
Authorization: Bearer <FIREBASE_ID_TOKEN>
```

---

## 🔐 Authentication Endpoints

### 1. Register User Profile
Creates or updates the authenticated user's profile in the datastore.
- **URL**: `/api/auth/register`
- **Method**: `POST`
- **Payload**:
  ```json
  {
    "uid": "firebase-auth-uid",
    "email": "user@example.com",
    "displayName": "Jane Doe"
  }
  ```
- **Response** `201 Created`:
  ```json
  {
    "success": true,
    "data": {
      "id": "firebase-auth-uid",
      "email": "user@example.com",
      "displayName": "Jane Doe",
      "role": "owner",
      "createdAt": "2026-07-04T19:00:00.000Z",
      "updatedAt": "2026-07-04T19:00:00.000Z"
    }
  }
  ```

### 2. Get User Profile
Retrieves current user status and roles.
- **URL**: `/api/auth/me`
- **Method**: `GET`
- **Response** `200 OK`:
  ```json
  {
    "success": true,
    "data": { ... }
  }
  ```

---

## 📁 Project Endpoints

### 1. List Projects
Returns projects where the user is an owner or member.
- **URL**: `/api/projects`
- **Method**: `GET`
- **Query Params**:
  - `limit` (optional, default 20)
- **Response** `200 OK`:
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "proj-uuid",
        "name": "Production Tasks",
        "description": "Critical tasks",
        "ownerId": "user-uid",
        "members": ["user-uid"]
      }
    ]
  }
  ```

### 2. Create Project
- **URL**: `/api/projects`
- **Method**: `POST`
- **Payload**:
  ```json
  {
    "name": "Integration Queues",
    "description": "Third party sync pipelines"
  }
  ```

---

## ⚙️ Queue Endpoints

### 1. Create Queue
- **URL**: `/api/queues/projects/:projectId/queues`
- **Method**: `POST`
- **Payload**:
  ```json
  {
    "name": "notification-emails",
    "priority": 7,
    "concurrencyLimit": 10,
    "retryPolicy": {
      "maxRetries": 3,
      "strategy": "exponential",
      "baseDelayMs": 5000,
      "maxDelayMs": 120000
    }
  }
  ```

### 2. Get Queue details & stats
Includes live job counts.
- **URL**: `/api/queues/:queueId`
- **Method**: `GET`

### 3. Control Queue status (Pause / Resume)
- **URL**: `/api/queues/:queueId/pause` (or `/resume`)
- **Method**: `POST`

---

## 🚀 Job Endpoints

### 1. Enqueue Job
Creates one or more background jobs under the queue.
- **URL**: `/api/queues/:queueId/jobs`
- **Method**: `POST`
- **Payload (Immediate)**:
  ```json
  {
    "type": "immediate",
    "priority": 5,
    "payload": {
      "simulatedDurationMs": 2000,
      "failureRate": 0.1
    }
  }
  ```
- **Payload (Delayed / Scheduled)**:
  ```json
  {
    "type": "delayed",
    "runAt": "2026-07-04T19:30:00.000Z",
    "payload": {}
  }
  ```
- **Payload (Cron / Recurring)**:
  ```json
  {
    "type": "cron",
    "cronExpr": "*/10 * * * *",
    "payload": {}
  }
  ```
- **Payload (Batch)**:
  ```json
  {
    "type": "batch",
    "batchItems": [
      { "userId": 1, "action": "sync" },
      { "userId": 2, "action": "sync" }
    ]
  }
  ```

### 2. Cancel Job
- **URL**: `/api/jobs/:jobId`
- **Method**: `DELETE`

### 3. Manually Retry Job
- **URL**: `/api/jobs/:jobId/retry`
- **Method**: `POST`

### 4. Job Logs & Executions
- **URL**: `/api/jobs/:jobId/logs` (Returns detailed step logs)
- **URL**: `/api/jobs/:jobId/executions` (Returns run duration history)
- **Method**: `GET`

---

## 💀 Dead Letter Queue (DLQ)

### 1. List DLQ Entries
- **URL**: `/api/dlq`
- **Method**: `GET`

### 2. Requeue DLQ Job
Re-queues the task back into active schedule.
- **URL**: `/api/dlq/:dlqId/requeue`
- **Method**: `POST`

---

## 📊 Metrics

### 1. System-wide Overview
- **URL**: `/api/metrics/overview`
- **Method**: `GET`
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "jobs": { "total": 12, "running": 1, "queued": 2, "completed": 8, "failed": 0, "dead": 1 },
      "queues": { "active": 2 },
      "workers": { "active": 1 },
      "successRate": 88
    }
  }
  ```
