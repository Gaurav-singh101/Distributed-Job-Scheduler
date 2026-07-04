# Distributed Job Scheduler Platform

A production-grade, distributed background job scheduling platform built using React, Tailwind CSS, Node.js, Express, and Firebase (Firestore).

---

## 🌟 Core Features

- **🔐 Robust Auth**: Complete Firebase user sign-up/login with secure JWT API route guards.
- **📁 Tenant Scopes**: Organization and Project structures where each project handles independent queues.
- **⚙️ Queue Controls**: Priority ordering (1-10), concurrency limits, pause/resume, and retry policies.
- **🚀 Advanced Jobs**: Support for Immediate, Delayed, Scheduled, Recurring (Cron), and Batch task processing.
- **🤖 Worker Engine**: Atomic task claiming via Firestore Transactions, heartbeats, and SIGTERM graceful shutdown.
- **📊 Real-time Monitoring**: Glassmorphic dashboard with live worker pings, queue stats, log streams, and analytics.
- **💀 DLQ Management**: Dedicated Dead Letter Queue dashboard for manual review, requeue, or discarding of failed runs.

---

## 📂 Project Structure

```
Codity/
├── frontend/               ← React + Vite + Tailwind UI
├── backend/                ← Express API server + Worker Engine
├── docs/                   ← System specs, ER, APIs, and decisions
└── README.md
```

---

## ⚙️ Setup & Installation

### Prerequisite
Install [Node.js](https://nodejs.org/) (v24.16.0+ recommended) and npm.

### 1. Firebase Project Setup
1. Create a Firebase Project on the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** (Email/Password sign-in).
3. Enable **Cloud Firestore** database in test mode.
4. Obtain the **Client SDK Config** (apiKey, projectId, etc.).
5. Go to **Project Settings > Service Accounts**, select Node.js, and click **Generate new private key**. Keep this file safe.

### 2. Configure Backend
Navigate to the `backend/` directory:
```bash
cd backend
```

Create a `.env` file based on `.env.example` and populate it:
```env
PORT=5000
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=your-service-account-client-email
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----\n"
JWT_SECRET=super-secret-key
```

Install dependencies and start the backend:
```bash
npm install
npm run dev
```

The server will run on `http://localhost:5000` and start a local background worker instance.

### 3. Configure Frontend
Navigate to the `frontend/` directory:
```bash
cd ../frontend
```

Create a `.env` file based on `.env.example` and fill in your Firebase Web Client config:
```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_API_BASE_URL=http://localhost:5000/api
```

Install dependencies and start the developer server:
```bash
npm install
npm run dev
```

The dashboard will open on `http://localhost:5173`.

---

## 🧪 Running Tests

To execute tests on the retry strategies, atomic claims, and validation middleware:
```bash
cd backend
npm test
```
