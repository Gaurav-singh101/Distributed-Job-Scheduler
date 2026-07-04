export default function StatCard({ icon, label, value, color = 'var(--color-accent)', delta, onClick }) {
  return (
    <div
      className="stat-card"
      style={{ '--accent-color': color, cursor: onClick ? 'pointer' : 'default' }}
      onClick={onClick}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div className="stat-number" style={{ color }}>
            {value ?? <span className="skeleton" style={{ width: 60, height: 32, display: 'inline-block' }} />}
          </div>
          <div className="stat-label">{label}</div>
          {delta !== undefined && (
            <div className="stat-change" style={{ color: delta >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}
            </div>
          )}
        </div>
        {icon && (
          <div style={{
            width: 40, height: 40, borderRadius: 10,
            background: `${color}20`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color,
          }}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
