import { Server, Cpu, Activity } from 'lucide-react';
import JobStatusBadge from './JobStatusBadge';
import { formatDistanceToNow } from 'date-fns';

export default function WorkerCard({ worker }) {
  const { id, hostname, status, activeJobCount = 0, lastHeartbeatAt, startedAt, isStale, metadata } = worker;

  const heartbeatAge = lastHeartbeatAt
    ? formatDistanceToNow(new Date(lastHeartbeatAt), { addSuffix: true })
    : 'never';

  const displayStatus = isStale ? 'offline' : status;

  return (
    <div className="card" style={{ borderColor: isStale ? 'rgba(239,68,68,0.2)' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8,
            background: isStale ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Server size={17} color={isStale ? 'var(--color-danger)' : 'var(--color-success)'} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.875rem', fontFamily: 'JetBrains Mono, monospace' }}>
              {hostname}
            </div>
            <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', marginTop: '2px', fontFamily: 'JetBrains Mono, monospace' }}>
              {id.slice(0, 12)}...
            </div>
          </div>
        </div>
        <JobStatusBadge status={displayStatus} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <div style={{ background: 'var(--color-bg-secondary)', borderRadius: 6, padding: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
            <Cpu size={12} /> Active Jobs
          </div>
          <div style={{ fontWeight: 700, fontSize: '1.125rem', color: activeJobCount > 0 ? 'var(--color-success)' : 'var(--color-text-primary)' }}>
            {activeJobCount}
          </div>
        </div>
        <div style={{ background: 'var(--color-bg-secondary)', borderRadius: 6, padding: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
            <Activity size={12} /> Heartbeat
          </div>
          <div style={{ fontWeight: 600, fontSize: '0.75rem', color: isStale ? 'var(--color-danger)' : 'var(--color-success)', marginTop: '2px' }}>
            {heartbeatAge}
          </div>
        </div>
      </div>

      {metadata && (
        <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
          Node {metadata.nodeVersion} · PID {metadata.pid}
        </div>
      )}
    </div>
  );
}
