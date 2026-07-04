# Architecture Overview

This document describes the high-level system architecture of the Distributed Job Scheduler platform.

## System Topology Diagram

The platform utilizes a decoupled ingestion and execution design.

```mermaid
graph TD
    Client[Web Dashboard / REST Clients]
    API[Express REST API]
    FS[(Cloud Firestore)]
    WorkerPool[Worker Engine Cluster]
    Worker1[Worker Node 1]
    Worker2[Worker Node 2]
    Scheduler[Cron Scheduler Service]
    WS[WebSocket server]

    Client -->|REST API requests| API
    API -->|Read/Write state| FS
    Client <-->|Live updates| WS
    API -.->|Emit events| WS

    WorkerPool -.->|Periodic poll / claim| FS
    Worker1 -->|Execute task thread pool| Worker1
    Worker2 -->|Execute task thread pool| Worker2

    Scheduler -->|Cron triggers & reschedule| FS
```

## Core Design Components

1. **Dashboard Interface (React + Vite + Tailwind CSS)**:
   Real-time UI utilizing web sockets to show active queue counts, worker status, job logs, and live health metrics.

2. **API Gateways (Express.js Router)**:
   Validates requests, handles authentication using Firebase ID tokens, manages user/project/queue configurations, and exposes metrics routes.

3. **Persistence Engine (Firestore NoSQL Database)**:
   Holds structured collections representing tenants (projects), queues, job lifecycle events, run logs, worker states, and retry policies.

4. **Distributed Polling Worker Cluster (WorkerEngine)**:
   Concurrently polls target queues, locks pending jobs atomically using **Firestore transactions** to guarantee single execution safety (idempotence support), runs workflows, tracks execution logs, and communicates status.

5. **Cron & Scheduler Service**:
   Monitors cron patterns and schedules recurrent events into standard queue pipelines when scheduled windows arrive.
