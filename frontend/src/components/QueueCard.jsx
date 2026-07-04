import { useNavigate } from 'react-router-dom';
import { List, Pause, Play, Trash2, ChevronRight } from 'lucide-react';
import JobStatusBadge from './JobStatusBadge';
import { queuesAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function QueueCard({ queue, onUpdate }) {
  const navigate = useNavigate();
  const { id, name, status, concurrencyLimit, priority, liveCounts = {}, stats = {} } = queue;

  async function togglePause(e) {
    e.stopPropagation();
    try {
      if (status === 'active') {
        await queuesAPI.pause(id);
        toast.success(`Queue "${name}" paused`);
      } else {
        await queuesAPI.resume(id);
        toast.success(`Queue "${name}" resumed`);
      }
      onUpdate?.();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const totalJobs = (liveCounts.queued || 0) + (liveCounts.running || 0) +
    (liveCounts.completed || 0) + (liveCounts.failed || 0);

  return (
    <div
      className="card"
      style={{ cursor: 'pointer' }}
      onClick={() => navigate(`/queues/${id}`)}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8,
            background: 'rgba(99,102,241,0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <List size={17} color="var(--color-accent)" />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
              P{priority} · {concurrencyLimit} concurrent
            </div>
          </div>
        </div>
        <JobStatusBadge status={status} />
      </div>

      {/* Mini stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '0.875rem' }}>
        {[
          { label: 'Queued',    val: liveCounts.queued || 0,    color: '#60a5fa' },
          { label: 'Running',   val: liveCounts.running || 0,   color: '#34d399' },
          { label: 'Done',      val: liveCounts.completed || 0, color: '#6ee7b7' },
          { label: 'Failed',    val: liveCounts.failed || 0,    color: '#f87171' },
        ].map(s => (
          <div key={s.label} style={{
            background: 'var(--color-bg-secondary)',
            borderRadius: 6,
            padding: '0.375rem',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: '0.625rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          id={`btn-queue-toggle-${id}`}
          onClick={togglePause}
          className={`btn btn-sm ${status === 'active' ? 'btn-secondary' : 'btn-success'}`}
        >
          {status === 'active' ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Resume</>}
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); navigate(`/queues/${id}`); }}
          className="btn btn-sm btn-secondary"
          style={{ marginLeft: 'auto' }}
        >
          View Jobs <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
}
