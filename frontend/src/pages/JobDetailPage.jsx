import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, AlertCircle, Play, Ban, ShieldAlert, Cpu } from 'lucide-react';
import { jobsAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import Topbar from '../components/Topbar';
import LoadingSpinner from '../components/LoadingSpinner';
import JobStatusBadge from '../components/JobStatusBadge';
import LogViewer from '../components/LogViewer';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();

  const [job, setJob] = useState(null);
  const [logs, setLogs] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [retryHistory, setRetryHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchJobDetails = useCallback(async () => {
    try {
      const [jobRes, logsRes, execsRes, retryRes] = await Promise.all([
        jobsAPI.get(id),
        jobsAPI.getLogs(id),
        jobsAPI.getExecutions(id),
        jobsAPI.getRetryHistory(id),
      ]);
      setJob(jobRes.data);
      setLogs(logsRes.data || []);
      setExecutions(execsRes.data || []);
      setRetryHistory(retryRes.data || []);
    } catch (err) {
      toast.error(err.message);
      navigate(-1);
    }
  }, [id, navigate]);

  useEffect(() => {
    setLoading(true);
    fetchJobDetails().finally(() => setLoading(false));
  }, [fetchJobDetails]);

  // Real-time update handler
  useEffect(() => {
    if (!socket) return;
    const handleUpdate = (data) => {
      if (data.jobId === id) {
        fetchJobDetails();
      }
    };
    socket.on('job:status', handleUpdate);
    return () => socket.off('job:status', handleUpdate);
  }, [socket, id, fetchJobDetails]);

  async function handleRetry() {
    setActionLoading(true);
    try {
      await jobsAPI.retry(id);
      toast.success('Job manually re-queued');
      fetchJobDetails();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel() {
    setActionLoading(true);
    try {
      await jobsAPI.cancel(id);
      toast.success('Job cancelled');
      fetchJobDetails();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading && !job) return <LoadingSpinner text="Loading job detail..." />;

  const canRetry = job?.status === 'failed' || job?.status === 'dead' || job?.status === 'cancelled';
  const canCancel = job?.status === 'queued' || job?.status === 'scheduled';

  return (
    <>
      <Topbar
        title={`Job details`}
        subtitle={job?.id}
        onRefresh={fetchJobDetails}
        loading={loading}
        actions={
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={14} /> Back
            </button>
            {canCancel && (
              <button id="btn-cancel-job" className="btn btn-danger btn-sm" onClick={handleCancel} disabled={actionLoading}>
                <Ban size={14} /> Cancel Job
              </button>
            )}
            {canRetry && (
              <button id="btn-retry-job" className="btn btn-primary btn-sm" onClick={handleRetry} disabled={actionLoading}>
                <Play size={14} /> Retry Now
              </button>
            )}
          </div>
        }
      />

      <div className="page-content" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '1.5rem' }}>
        {/* Main Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Card: Configuration & Payload */}
          <div className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Parameters & State</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Name</div>
                <div style={{ fontWeight: 500, marginTop: '2px' }}>{job?.name || '-'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Status</div>
                <div style={{ marginTop: '2px' }}><JobStatusBadge status={job?.status} /></div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Type</div>
                <div style={{ textTransform: 'capitalize', marginTop: '2px' }}>{job?.type}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Priority</div>
                <div style={{ marginTop: '2px' }}>P{job?.priority}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Worker ID</div>
                <div className="text-mono" style={{ fontSize: '0.8rem', marginTop: '2px', color: job?.workerId ? 'var(--color-success)' : 'inherit' }}>
                  {job?.workerId ? job.workerId.slice(0, 12) + '...' : 'none'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Next Run / Executed At</div>
                <div style={{ fontSize: '0.8rem', marginTop: '2px' }}>
                  {job?.runAt ? format(new Date(job.runAt), 'yyyy-MM-dd HH:mm:ss') : '-'}
                </div>
              </div>
            </div>

            <div className="divider" />

            <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Payload</h3>
            <pre className="text-mono" style={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              padding: '0.75rem',
              fontSize: '0.8rem',
              overflowX: 'auto',
              color: '#34d399',
            }}>
              {JSON.stringify(job?.payload || {}, null, 2)}
            </pre>
          </div>

          {/* Logs */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Execution Logs</h2>
              <span className="badge badge-idle" style={{ fontSize: '0.65rem' }}>Live Log Stream</span>
            </div>
            <LogViewer logs={logs} />
          </div>
        </div>

        {/* Side Panel: Lifecycle timeline & executions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Timeline Card */}
          <div className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem' }}>Job Life Cycle</h2>
            <div className="timeline">
              <div className="timeline-item">
                <div className="timeline-dot" />
                <div className="timeline-label">Created</div>
                <div className="timeline-time">
                  {job?.createdAt ? format(new Date(job.createdAt), 'yyyy-MM-dd HH:mm:ss') : ''}
                </div>
              </div>
              {job?.claimedAt && (
                <div className="timeline-item">
                  <div className="timeline-dot" style={{ background: 'var(--color-warning)' }} />
                  <div className="timeline-label">Claimed by worker</div>
                  <div className="timeline-time">{format(new Date(job.claimedAt), 'yyyy-MM-dd HH:mm:ss')}</div>
                </div>
              )}
              {job?.startedAt && (
                <div className="timeline-item">
                  <div className="timeline-dot" style={{ background: 'var(--color-success)' }} />
                  <div className="timeline-label">Started Running</div>
                  <div className="timeline-time">{format(new Date(job.startedAt), 'yyyy-MM-dd HH:mm:ss')}</div>
                </div>
              )}
              {job?.completedAt && (
                <div className="timeline-item" style={{ paddingBottom: 0 }}>
                  <div className="timeline-dot" style={{ background: 'var(--color-success)' }} />
                  <div className="timeline-label">Completed</div>
                  <div className="timeline-time">{format(new Date(job.completedAt), 'yyyy-MM-dd HH:mm:ss')}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-success)', marginTop: '0.25rem' }}>
                    Duration: {job.duration}ms
                  </div>
                </div>
              )}
              {job?.deadAt && (
                <div className="timeline-item" style={{ paddingBottom: 0 }}>
                  <div className="timeline-dot" style={{ background: 'var(--color-danger)' }} />
                  <div className="timeline-label">Moved to DLQ</div>
                  <div className="timeline-time">{format(new Date(job.deadAt), 'yyyy-MM-dd HH:mm:ss')}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '0.25rem' }}>
                    Permanently Failed
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Last Error / Output info */}
          {job?.lastError && (
            <div className="card" style={{ borderColor: 'rgba(239, 68, 68, 0.3)', background: 'rgba(239, 68, 68, 0.05)' }}>
              <div style={{ display: 'flex', gap: '0.5rem', color: 'var(--color-danger)', marginBottom: '0.5rem', alignItems: 'center' }}>
                <ShieldAlert size={16} />
                <h3 style={{ fontSize: '0.875rem', fontWeight: 600 }}>Last Error Message</h3>
              </div>
              <p style={{ fontSize: '0.8rem', fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all' }}>
                {job.lastError}
              </p>
            </div>
          )}

          {/* Execution History */}
          <div className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Executions ({executions.length})</h2>
            {executions.length === 0 ? (
              <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>No runs registered.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {executions.map((exec, idx) => (
                  <div key={exec.id || idx} style={{
                    background: 'var(--color-bg-secondary)',
                    borderRadius: 8,
                    padding: '0.75rem',
                    border: '1px solid var(--color-border)',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.375rem' }}>
                      <span className="text-mono" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Attempt #{exec.attempt || (executions.length - idx)}</span>
                      <JobStatusBadge status={exec.status} showDot={false} />
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      Worker: <span className="text-mono">{exec.workerId?.slice(0, 8)}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      Duration: {exec.duration ? `${exec.duration}ms` : 'running...'}
                    </div>
                    {exec.error && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '0.375rem', borderTop: '1px solid rgba(239,68,68,0.1)', paddingTop: '0.375rem' }}>
                        Error: {exec.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
