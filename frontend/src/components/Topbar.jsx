import { Bell, RefreshCw } from 'lucide-react';

export default function Topbar({ title, subtitle, actions, onRefresh, loading }) {
  return (
    <header className="topbar">
      <div>
        {title && <h1 style={{ fontSize: '1rem', fontWeight: 600 }}>{title}</h1>}
        {subtitle && <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '1px' }}>{subtitle}</p>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {onRefresh && (
          <button id="btn-refresh" onClick={onRefresh} className="btn btn-secondary btn-sm btn-icon" disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        )}
        {actions}
      </div>
    </header>
  );
}
