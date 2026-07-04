import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Plus, Play, Pause, Trash2, ArrowLeft, RefreshCw, Layers } from 'lucide-react';
import { queuesAPI, jobsAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import Topbar from '../components/Topbar';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import JobStatusBadge from '../components/JobStatusBadge';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function QueueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();
  
  const [queue, setQueue] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateJob, setShowCreateJob] = useState(false);
  const [creating, setCreating] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Form state
  const [jobForm, setJobForm] = useState({
    name: '',
    type: 'immediate',
    priority: 5,
    payloadRaw: '{}',
    runAt: new Date(Date.now() + 60000).toISOString().slice(0, 16), // default 1 min future
    cronExpr: '*/5 * * * *',
    batchItemsRaw: '[\n  {"id": 1, "task": "A"},\n  {"id": 2, "task": "B"}\n]',
  });

  const fetchQueueData = useCallback(async () => {
    try {
      const qRes = await queuesAPI.get(id);
      setQueue(qRes.data);
    } catch (err) {
      toast.error(err.message);
      navigate('/projects');
    }
  }, [id, navigate]);

  const fetchJobs = useCallback(async () => {
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      const jRes = await jobsAPI.list(id, params);
      setJobs(jRes.data || []);
    } catch (err) {
      console.error(err);
    }
  }, [id, statusFilter, typeFilter]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchQueueData(), fetchJobs()]);
    setLoading(false);
  }, [fetchQueueData, fetchJobs]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Handle WebSocket updates
  useEffect(() => {
    if (!socket) return;
    const handleJobUpdate = () => {
      fetchJobs();
      fetchQueueData();
    };
    socket.on('job:status', handleJobUpdate);
    socket.on('job:scheduled', handleJobUpdate);
    return () => {
      socket.off('job:status', handleJobUpdate);
      socket.off('job:scheduled', handleJobUpdate);
    };
  }, [socket, fetchJobs, fetchQueueData]);

  async function toggleQueueStatus() {
    if (!queue) return;
    try {
      if (queue.status === 'active') {
        await queuesAPI.pause(id);
        toast.success('Queue paused');
      } else {
        await queuesAPI.resume(id);
        toast.success('Queue activated');
      }
      fetchQueueData();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleCreateJob(e) {
    e.preventDefault();
    setCreating(true);
    try {
      // Validate & Parse Payload
      let parsedPayload = {};
      if (jobForm.type !== 'batch') {
        try {
          parsedPayload = JSON.parse(jobForm.payloadRaw);
        } catch (err) {
          throw new Error('Invalid JSON in Job Payload');
        }
      }

      // Parse Batch Items
      let parsedBatchItems = [];
      if (jobForm.type === 'batch') {
        try {
          parsedBatchItems = JSON.parse(jobForm.batchItemsRaw);
          if (!Array.isArray(parsedBatchItems)) {
            throw new Error('Batch items must be a JSON array');
          }
        } catch (err) {
          throw new Error(err.message || 'Invalid JSON in Batch Items');
        }
      }

      const body = {
        name: jobForm.name || undefined,
        type: jobForm.type,
        priority: parseInt(jobForm.priority),
        payload: parsedPayload,
        runAt: (jobForm.type === 'delayed' || jobForm.type === 'scheduled') ? new Date(jobForm.runAt).toISOString() : undefined,
        cronExpr: jobForm.type === 'cron' ? jobForm.cronExpr : undefined,
        batchItems: jobForm.type === 'batch' ? parsedBatchItems : undefined,
      };

      await jobsAPI.create(id, body);
      toast.success(jobForm.type === 'batch' ? 'Batch jobs created successfully!' : 'Job created successfully!');
      setShowCreateJob(false);
      // Reset form
      setJobForm({
        name: '',
        type: 'immediate',
        priority: 5,
        payloadRaw: '{}',
        runAt: new Date(Date.now() + 60000).toISOString().slice(0, 16),
        cronExpr: '*/5 * * * *',
        batchItemsRaw: '[\n  {"id": 1, "task": "A"},\n  {"id": 2, "task": "B"}\n]',
      });
      refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  }

  if (loading && !queue) return <LoadingSpinner text="Loading queue details..." />;

  return (
    <>
      <Topbar
        title={`Queue: ${queue?.name}`}
        subtitle={`Priority: P${queue?.priority} · Max Concurrency: ${queue?.concurrencyLimit}`}
        onRefresh={refreshAll}
        loading={loading}
        actions={
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/projects/${queue?.projectId}`)}>
              <ArrowLeft size={14} /> Back
            </button>
            <button
              id="btn-queue-toggle-detail"
              className={`btn btn-sm ${queue?.status === 'active' ? 'btn-secondary' : 'btn-success'}`}
              onClick={toggleQueueStatus}
            >
              {queue?.status === 'active' ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Resume</>}
            </button>
            <button id="btn-create-job" className="btn btn-primary btn-sm" onClick={() => setShowCreateJob(true)}>
              <Plus size={15} /> Add Job
            </button>
          </div>
        }
      />

      <div className="page-content">
        {/* Live status indicators */}
        {queue?.liveCounts && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
            {[
              { label: 'Queued', value: queue.liveCounts.queued, color: '#60a5fa' },
              { label: 'Running', value: queue.liveCounts.running, color: '#34d399' },
              { label: 'Completed', value: queue.liveCounts.completed, color: '#6ee7b7' },
              { label: 'Failed', value: queue.liveCounts.failed, color: '#f87171' },
              { label: 'Dead', value: queue.liveCounts.dead, color: '#94a3b8' },
            ].map(card => (
              <div key={card.label} style={{
                background: 'var(--color-bg-card)',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: card.color }}>{card.value ?? 0}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', marginTop: '2px' }}>{card.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Filter controls */}
        <div className="card card-sm" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Status:</span>
            <select
              id="select-filter-status"
              className="form-input"
              style={{ width: '130px', padding: '0.375rem 0.5rem' }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="queued">Queued</option>
              <option value="scheduled">Scheduled</option>
              <option value="claimed">Claimed</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="dead">Dead</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Type:</span>
            <select
              id="select-filter-type"
              className="form-input"
              style={{ width: '130px', padding: '0.375rem 0.5rem' }}
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="immediate">Immediate</option>
              <option value="delayed">Delayed</option>
              <option value="scheduled">Scheduled</option>
              <option value="cron">Cron (Recurring)</option>
              <option value="batch">Batch</option>
            </select>
          </div>
          
          <button id="btn-apply-filters" className="btn btn-secondary btn-sm" onClick={fetchJobs} style={{ marginLeft: 'auto' }}>
            Apply Filters
          </button>
        </div>

        {/* Jobs List Table */}
        {jobs.length === 0 ? (
          <EmptyState
            title="No jobs found"
            description="Add a new job to start processing."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Job ID</th>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Run At / Cron</th>
                  <th>Retries</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map(job => (
                  <tr key={job.id}>
                    <td className="td-mono">
                      <Link to={`/jobs/${job.id}`} style={{ color: 'var(--color-accent)', textDecoration: 'none' }}>
                        {job.id.slice(0, 8)}...
                      </Link>
                    </td>
                    <td>{job.name || '-'}</td>
                    <td style={{ textTransform: 'capitalize' }}>{job.type}</td>
                    <td>P{job.priority}</td>
                    <td>
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                      {job.type === 'cron' ? (
                        <code style={{ background: 'var(--color-bg-secondary)', padding: '0.2rem 0.4rem', borderRadius: 4 }}>
                          {job.cronExpr}
                        </code>
                      ) : (
                        job.runAt ? format(new Date(job.runAt), 'MMM d, HH:mm:ss') : '-'
                      )}
                    </td>
                    <td>{job.retryCount || 0}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                      {job.createdAt ? format(new Date(job.createdAt), 'MMM d, HH:mm:ss') : '-'}
                    </td>
                    <td>
                      <Link to={`/jobs/${job.id}`} className="btn btn-secondary btn-sm">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Job Modal */}
      <Modal isOpen={showCreateJob} onClose={() => setShowCreateJob(false)} title="Enqueue New Job">
        <form onSubmit={handleCreateJob} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Job Name (Optional)</label>
            <input
              id="input-job-name"
              className="form-input"
              placeholder="e.g. process-invoice-491"
              value={jobForm.name}
              onChange={e => setJobForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Job Type</label>
              <select
                id="select-job-type"
                className="form-input"
                value={jobForm.type}
                onChange={e => setJobForm(f => ({ ...f, type: e.target.value }))}
              >
                <option value="immediate">Immediate</option>
                <option value="delayed">Delayed (Run in future)</option>
                <option value="scheduled">Scheduled (Specific time)</option>
                <option value="cron">Cron (Recurring)</option>
                <option value="batch">Batch (Multiple payloads)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Priority (1-10)</label>
              <input
                id="input-job-priority"
                type="number"
                min="1"
                max="10"
                className="form-input"
                value={jobForm.priority}
                onChange={e => setJobForm(f => ({ ...f, priority: e.target.value }))}
              />
            </div>
          </div>

          {/* Conditional Input based on Job Type */}
          {(jobForm.type === 'delayed' || jobForm.type === 'scheduled') && (
            <div className="form-group">
              <label className="form-label">Run At Time *</label>
              <input
                id="input-job-runat"
                type="datetime-local"
                className="form-input"
                value={jobForm.runAt}
                onChange={e => setJobForm(f => ({ ...f, runAt: e.target.value }))}
                required
              />
            </div>
          )}

          {jobForm.type === 'cron' && (
            <div className="form-group">
              <label className="form-label">Cron Expression *</label>
              <input
                id="input-job-cron"
                className="form-input"
                placeholder="e.g. */5 * * * * (every 5 mins)"
                value={jobForm.cronExpr}
                onChange={e => setJobForm(f => ({ ...f, cronExpr: e.target.value }))}
                required
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                Format: minute hour day-of-month month day-of-week
              </span>
            </div>
          )}

          {jobForm.type !== 'batch' ? (
            <div className="form-group">
              <label className="form-label">Payload (JSON)</label>
              <textarea
                id="input-job-payload"
                className="form-input text-mono"
                rows={4}
                value={jobForm.payloadRaw}
                onChange={e => setJobForm(f => ({ ...f, payloadRaw: e.target.value }))}
                style={{ resize: 'vertical', fontSize: '0.8rem' }}
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                Tip: Add <code>&quot;failureRate&quot;: 0.5</code> or <code>&quot;simulatedDurationMs&quot;: 2000</code> to test failures/concurrency.
              </span>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">Batch Items (JSON Array of objects)</label>
              <textarea
                id="input-job-batch"
                className="form-input text-mono"
                rows={5}
                value={jobForm.batchItemsRaw}
                onChange={e => setJobForm(f => ({ ...f, batchItemsRaw: e.target.value }))}
                style={{ resize: 'vertical', fontSize: '0.8rem' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowCreateJob(false)}>Cancel</button>
            <button id="btn-save-job" type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Creating...' : 'Enqueue'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
