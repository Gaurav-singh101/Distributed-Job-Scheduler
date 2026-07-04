const { getDb } = require('../config/firebase');
const { v4: uuidv4 } = require('uuid');

class FirestoreService {
  // ─── Generic CRUD ────────────────────────────────────────────────────────

  async create(collection, data, customId = null) {
    const db = getDb();
    const id = customId || uuidv4();
    const doc = { ...data, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await db.collection(collection).doc(id).set(doc);
    return doc;
  }

  async get(collection, id) {
    const db = getDb();
    const snap = await db.collection(collection).doc(id).get();
    return snap.exists ? snap.data() : null;
  }

  async update(collection, id, data) {
    const db = getDb();
    const updated = { ...data, updatedAt: new Date().toISOString() };
    await db.collection(collection).doc(id).update(updated);
    return updated;
  }

  async delete(collection, id) {
    const db = getDb();
    await db.collection(collection).doc(id).delete();
    return true;
  }

  async list(collection, filters = [], orderBy = null, limit = 500, startAfter = null) {
    const db = getDb();
    let query = db.collection(collection);

    filters.forEach(([field, op, value]) => {
      query = query.where(field, op, value);
    });

    // NOTE: We intentionally do NOT apply .orderBy() here to avoid
    // requiring Firestore composite indexes. Sorting is done in-memory below.
    if (limit) query = query.limit(limit);
    if (startAfter) query = query.startAfter(startAfter);

    const snap = await query.get();
    let docs = snap.docs.map(d => d.data());

    // Sort in memory — avoids Firestore composite index requirement
    if (orderBy) {
      const { field, direction = 'asc' } = orderBy;
      docs.sort((a, b) => {
        const av = a[field] ?? '';
        const bv = b[field] ?? '';
        const cmp = av < bv ? -1 : av > bv ? 1 : 0;
        return direction === 'desc' ? -cmp : cmp;
      });
    }

    return docs;
  }


  // ─── Atomic Job Claiming (Firestore Transaction) ─────────────────────────

  async claimJob(workerId, queueId) {
    const db = getDb();

    return await db.runTransaction(async (tx) => {
      const now = new Date().toISOString();

      // Query for next claimable job in this queue (no compound orderBy = no index needed)
      const snap = await db.collection('jobs')
        .where('queueId', '==', queueId)
        .where('status', '==', 'queued')
        .where('runAt', '<=', now)
        .limit(5)
        .get();

      if (snap.empty) return null;

      // Pick highest priority job in memory
      const jobs = snap.docs.map(d => d.data()).sort((a, b) => {
        // Sort by priority desc, then runAt asc
        if (b.priority !== a.priority) return (b.priority || 5) - (a.priority || 5);
        return a.runAt < b.runAt ? -1 : 1;
      });

      const job = jobs[0];
      const jobDocRef = db.collection('jobs').doc(job.id);


      // Double-check status inside transaction (optimistic lock)
      if (job.status !== 'queued') return null;

      const updatedJob = {
        ...job,
        status: 'claimed',
        workerId,
        claimedAt: now,
        updatedAt: now,
      };

      tx.update(jobDocRef, {
        status: 'claimed',
        workerId,
        claimedAt: now,
        updatedAt: now,
      });


      return updatedJob;
    });
  }

  // ─── Subcollections ───────────────────────────────────────────────────────

  async addLog(jobId, executionId, level, message, meta = {}) {
    const db = getDb();
    const id = uuidv4();
    const log = {
      id,
      jobId,
      executionId,
      level,
      message,
      meta,
      timestamp: new Date().toISOString(),
    };
    await db.collection('job_logs').doc(id).set(log);
    return log;
  }

  async getJobLogs(jobId, limit = 100) {
    return this.list(
      'job_logs',
      [['jobId', '==', jobId]],
      { field: 'timestamp', direction: 'asc' },
      limit
    );
  }

  async countWhere(collection, filters = []) {
    const db = getDb();
    let query = db.collection(collection);
    filters.forEach(([field, op, value]) => {
      query = query.where(field, op, value);
    });
    const snap = await query.count().get();
    return snap.data().count;
  }
}

module.exports = new FirestoreService();
