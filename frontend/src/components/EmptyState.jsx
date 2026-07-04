import { Inbox } from 'lucide-react';

export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        {icon ? icon : <Inbox size={40} strokeWidth={1.2} color="var(--color-text-muted)" />}
      </div>
      {title && <div className="empty-state-text">{title}</div>}
      {description && <div className="empty-state-sub">{description}</div>}
      {action && <div style={{ marginTop: '0.75rem' }}>{action}</div>}
    </div>
  );
}
