# Design Decisions Document

This document outlines key technical decisions, architectural trade-offs, and design patterns implemented in the Distributed Job Scheduler.

## 1. Relational ER vs. Firestore (NoSQL)
* **Context**: The assignment description requests database structures containing Primary Keys, Foreign Keys, cascades, normalization, and relational index behaviors. However, the user-supplied stack is **Firebase** (commonly leveraging Firestore or Realtime Database).
* **Decision**: We chose **Cloud Firestore** as the persistence layer. To align with the database design prompt, we modeled collections with structured properties (acting as foreign reference keys) and designed index mappings. Additionally, we provided a conceptual SQL ER diagram mapping representing equivalent relational schemas for theoretical compliance.
* **Trade-off**: Firestore simplifies scaling and provides native real-time subscriptions, but lacks server-side foreign key constraints or automatic cascade deletes, which must be managed by the application layer.

## 2. Distributed Locking & Atomic Claiming
* **Problem**: In a distributed system, multiple worker nodes polling the same database queue could pick up the same job simultaneously, resulting in double execution.
* **Solution**: We implemented **Firestore Transactions**. 
  - The transaction queries jobs matching: `status == 'queued' AND runAt <= now()`.
  - Inside the atomic transaction wrapper, the job's status is inspected.
  - If status remains `'queued'`, it updates status to `'claimed'`, registers the `workerId`, and commits.
  - If another worker claims it in the fraction of a second prior, the transaction fails and the next job is evaluated.
* **Trade-off**: Transactions offer high reliability and prevent double execution but introduce slight overhead. Under extremely high task ingestions, database lock contention could occur. We mitigate this using randomized delay pings.

## 3. Worker Polling Model vs. Event-Driven Push
* **Context**: The worker engine must process jobs as they become due.
* **Option A**: Event-driven push triggers via Firestore `onCreate` document triggers.
* **Option B**: Pull-based interval polling.
* **Decision**: We selected a **polling queue consumer model**. Workers periodically pull active queues and query due jobs.
* **Trade-off**: Polling creates minor database read overhead even when idle, but is much simpler to implement locally, easily handles queue throttling/pause controls, and respects concurrency limits perfectly by checking thread capacity before polling.

## 4. Graceful Shutdown & Heartbeats
* **Context**: If worker nodes exit abruptly, jobs currently in a `'running'` state will hang forever.
* **Solution**: 
  - **Graceful Shutdown**: Workers listen for `SIGINT` / `SIGTERM` signals. Upon intercept, they stop polling and wait for all active thread promises to resolve before updating their state to offline.
  - **Heartbeats & Staleness**: Active workers ping the database every 10 seconds. The API dashboard detects stale workers (no ping in 30 seconds). Any running jobs associated with a stale worker can be reclaimed or manually retried.
