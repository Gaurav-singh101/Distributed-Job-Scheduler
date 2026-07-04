import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { dlqAPI } from '../services/api';
import Topbar from '../components/Topbar';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { Skull, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function DLQPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDLQ = useCallback(async () => {
    try {
      setLoading(true);
      const res = await dlqAPI.list();
      setEntries(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDLQ();
  }, [fetchDLQ]);

  async function handleRequeue(id) {
    setActionLoading(true);
    try {
      await dlqAPI.requeue(id);
      toast.success('Job successfully re-queued');
      fetchDLQ();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDiscard(id) {
    setActionLoading(true);
    try {
      await dlqAPI.discard(id);
      toast.success('DLQ entry discarded');
      fetchDLQ();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <>
      <Topbar
        title="Dead Letter Queue"
        subtitle="Review and manage permanently failed jobs"
        onRefresh={fetchDLQ}
        loading={loading}
      />
      <div className="page-content">
        {loading && entries.length === 0 ? (
          <LoadingSpinner text="Loading DLQ entries..." />
        ) : entries.length === 0 ? (
          <EmptyState
            title="Dead Letter Queue is empty"
            description="All job failures are retrying or completed successfully."
          />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Job ID</th>
                  <th>Failed At</th>
                  <th>Queue</th>
                  <th>Failures</th>
                  <th>Reason</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.id}>
                    <td className="td-mono">
                      <Link to={`/jobs/${entry.originalJobId}`} style={{ color: 'var(--color-accent)', textDecoration: 'none' }}>
                        {entry.originalJobId.slice(0, 8)}...
                      </Link>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                      {entry.failedAt ? format(new Date(entry.failedAt), 'MMM d, HH:mm:ss') : '-'}
                    </td>
                    <td>{entry.queueId ? entry.queueId.slice(0, 10) + '...' : '-'}</td>
                    <td>{entry.retryCount || 0} attempts</td>
                    <td style={{ color: 'var(--color-danger)', fontSize: '0.8rem', maxWidth: '300px', wordBreak: 'break-all' }}>
                      {entry.failureReason}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          id={`btn-requeue-${entry.id}`}
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRequeue(entry.id)}
                          disabled={actionLoading}
                          title="Retry job"
                        >
                          <RotateCcw size={13} /> Requeue
                        </button>
                        <button
                          id={`btn-discard-${entry.id}`}
                          className="btn btn-danger btn-sm btn-icon"
                          onClick={() => handleDiscard(entry.id)}
                          disabled={actionLoading}
                          title="Discard job"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
