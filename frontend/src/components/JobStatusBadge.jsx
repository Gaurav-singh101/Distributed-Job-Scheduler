const STATUS_CONFIG = {
  queued:    { label: 'Queued',    cls: 'badge-queued',    dot: 'blue'   },
  scheduled: { label: 'Scheduled', cls: 'badge-scheduled', dot: 'blue'   },
  claimed:   { label: 'Claimed',   cls: 'badge-claimed',   dot: 'yellow' },
  running:   { label: 'Running',   cls: 'badge-running',   dot: 'green'  },
  completed: { label: 'Completed', cls: 'badge-completed', dot: 'green'  },
  failed:    { label: 'Failed',    cls: 'badge-failed',    dot: 'red'    },
  dead:      { label: 'Dead',      cls: 'badge-dead',      dot: 'gray'   },
  cancelled: { label: 'Cancelled', cls: 'badge-cancelled', dot: 'gray'   },
  active:    { label: 'Active',    cls: 'badge-active',    dot: 'green'  },
  paused:    { label: 'Paused',    cls: 'badge-paused',    dot: 'yellow' },
  idle:      { label: 'Idle',      cls: 'badge-idle',      dot: 'blue'   },
  busy:      { label: 'Busy',      cls: 'badge-busy',      dot: 'green'  },
  offline:   { label: 'Offline',   cls: 'badge-offline',   dot: 'gray'   },
};

export default function JobStatusBadge({ status, showDot = true }) {
  const cfg = STATUS_CONFIG[status] || { label: status, cls: 'badge-queued', dot: 'gray' };
  return (
    <span className={`badge ${cfg.cls}`}>
      {showDot && <span className={`pulse-dot ${cfg.dot}`} />}
      {cfg.label}
    </span>
  );
}
