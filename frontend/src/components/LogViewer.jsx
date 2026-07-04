import { useEffect, useRef } from 'react';
import { format } from 'date-fns';

const LOG_COLORS = {
  info:  'log-info',
  warn:  'log-warn',
  error: 'log-error',
  debug: 'log-debug',
  success: 'log-success',
};

export default function LogViewer({ logs = [], autoScroll = true }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  return (
    <div className="log-viewer">
      {logs.length === 0 && (
        <div style={{ color: 'var(--color-text-muted)', padding: '0.5rem' }}>No logs yet...</div>
      )}
      {logs.map((log) => (
        <div key={log.id} style={{ marginBottom: '2px' }}>
          <span className="log-time">
            {log.timestamp ? format(new Date(log.timestamp), 'HH:mm:ss.SSS') : ''}
          </span>
          <span style={{ marginRight: '0.5rem', opacity: 0.6, textTransform: 'uppercase', fontSize: '0.7rem' }}>
            [{log.level}]
          </span>
          <span className={LOG_COLORS[log.level] || 'log-info'}>{log.message}</span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
