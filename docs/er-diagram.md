# Database Schema Design

This document details the database schema. While the system implements **Cloud Firestore (NoSQL)** for storage, we model the collection attributes with clear relational mappings (Primary Keys, Foreign Keys, indexes) to meet relational schema expectations.

## Entity Relationship Diagram (Conceptual)

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--|{ QUEUES : contains
    QUEUES ||--o{ JOBS : schedules
    JOBS ||--o{ JOB_EXECUTIONS : records
    JOBS ||--o{ RETRY_HISTORY : logs
    JOBS ||--o{ DLQ : moves_to
    WORKERS ||--o{ JOB_EXECUTIONS : executes
```

## Schema Definitions

### 1. `users`
Represents authentication and tenant profiles.
- `id` (String, PK): Matches the Firebase Auth User ID (`uid`).
- `email` (String, Indexed): User's primary login email.
- `displayName` (String): Human-readable name.
- `role` (String): Role-Based Access Control (`owner` | `admin` | `viewer`).
- `createdAt` (Timestamp): Record creation date.

### 2. `projects`
Logical tenant container for a group of job queues.
- `id` (String, PK): Unique project identifier.
- `name` (String): Project name.
- `description` (String): Short description.
- `ownerId` (String, FK -> `users.id`): Creator/owner profile.
- `members` (Array of Strings, FK -> `users.id`): List of user IDs with shared access.

### 3. `queues`
Defines processing channels and scheduling guidelines.
- `id` (String, PK): Unique queue identifier.
- `projectId` (String, FK -> `projects.id`): Owner project ID.
- `name` (String): Queue name.
- `priority` (Integer, Indexed): Default priority ranking (1 to 10).
- `concurrencyLimit` (Integer): Thread pool limit per worker node.
- `status` (String): Processing status (`active` | `paused`).
- `retryPolicy` (Map):
  - `maxRetries` (Integer)
  - `strategy` (String: `fixed` | `linear` | `exponential`)
  - `baseDelayMs` (Integer)
  - `maxDelayMs` (Integer)
- `stats` (Map): Count aggregates (enqueued, completed, failed, dead).

### 4. `jobs`
Represents individual task payloads, triggers, and lifecycle states.
- `id` (String, PK): Unique job identifier.
- `queueId` (String, FK -> `queues.id`): Associated queue.
- `projectId` (String, FK -> `projects.id`): Parent project.
- `name` (String): Friendly identifier name.
- `type` (String): Ingestion strategy (`immediate` | `delayed` | `scheduled` | `cron` | `batch`).
- `payload` (Map): User-provided parameters for execution.
- `status` (String, Indexed): Lifecycle stage (`queued` | `scheduled` | `claimed` | `running` | `completed` | `failed` | `dead` | `cancelled`).
- `priority` (Integer): Queue priority ranking override (1 to 10).
- `runAt` (Timestamp, Indexed): ISO timestamp when the job becomes due.
- `cronExpr` (String, Nullable): Cron execution pattern for recurring jobs.
- `workerId` (String, FK -> `workers.id`, Nullable): Assigned worker during execution.
- `retryCount` (Integer): Current execution attempt count.
- `lastError` (String, Nullable): Text of the latest failed attempt's error log.

### 5. `job_executions`
Maintains individual run attempt details.
- `id` (String, PK): Execution run identifier.
- `jobId` (String, FK -> `jobs.id`): Job ref.
- `queueId` (String, FK -> `queues.id`): Queue ref.
- `workerId` (String, FK -> `workers.id`): Active worker node.
- `status` (String): Output result (`running` | `completed` | `failed`).
- `startedAt` (Timestamp)
- `completedAt` (Timestamp, Nullable)
- `duration` (Integer, Nullable): Total execution milliseconds.
- `output` (Map, Nullable): Return data from successful completions.
- `error` (String, Nullable): Message logged upon task failure.

### 6. `workers`
Node host registry for checking health/status.
- `id` (String, PK): Unique worker instance GUID.
- `hostname` (String): Host computer name.
- `status` (String): Load state (`idle` | `busy` | `offline`).
- `currentJobIds` (Array of Strings): Active job locks.
- `lastHeartbeatAt` (Timestamp, Indexed): Timestamp of the last ping signal.

### 7. `dlq` (Dead Letter Queue)
Dead state parking lot for jobs exceeding maximum retries.
- `id` (String, PK): DLQ identifier.
- `originalJobId` (String, FK -> `jobs.id`): Original job reference.
- `queueId` (String, FK -> `queues.id`)
- `payload` (Map)
- `failureReason` (String)
- `failedAt` (Timestamp)
