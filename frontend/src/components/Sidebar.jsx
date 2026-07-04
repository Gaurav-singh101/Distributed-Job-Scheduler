import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  LayoutDashboard, FolderOpen, List, Server, Skull, BarChart3,
  Settings, LogOut, Zap, Wifi, WifiOff
} from 'lucide-react';

const NAV_ITEMS = [
  { section: 'Overview' },
  { path: '/', icon: <LayoutDashboard size={16} />, label: 'Dashboard', id: 'nav-dashboard' },
  { path: '/metrics', icon: <BarChart3 size={16} />, label: 'Metrics', id: 'nav-metrics' },

  { section: 'Manage' },
  { path: '/projects', icon: <FolderOpen size={16} />, label: 'Projects', id: 'nav-projects' },
  { path: '/queues', icon: <List size={16} />, label: 'All Queues', id: 'nav-queues' },

  { section: 'System' },
  { path: '/workers', icon: <Server size={16} />, label: 'Workers', id: 'nav-workers' },
  { path: '/dlq', icon: <Skull size={16} />, label: 'Dead Letter Queue', id: 'nav-dlq' },
  { path: '/settings', icon: <Settings size={16} />, label: 'Settings', id: 'nav-settings' },
];

export default function Sidebar() {
  const { user, userProfile, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">
          <Zap size={18} color="white" />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.9375rem', letterSpacing: '-0.01em' }}>
            JobFlow
          </div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', marginTop: '1px' }}>
            Scheduler Platform
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item, i) => {
          if (item.section) {
            return (
              <div className="nav-section" key={`section-${i}`}>
                <div className="nav-section-label">{item.section}</div>
              </div>
            );
          }
          return (
            <NavLink
              key={item.path}
              to={item.path}
              id={item.id}
              end={item.path === '/'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--color-border)' }}>
        {/* WS Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          {connected
            ? <><Wifi size={13} color="var(--color-success)" /> <span style={{ color: 'var(--color-success)' }}>Live</span></>
            : <><WifiOff size={13} color="var(--color-danger)" /> <span style={{ color: 'var(--color-danger)' }}>Offline</span></>
          }
        </div>

        {/* User */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.75rem', fontWeight: 700, color: 'white', flexShrink: 0,
            }}>
              {(userProfile?.displayName || user?.email || 'U')[0].toUpperCase()}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {userProfile?.displayName || user?.email?.split('@')[0] || 'User'}
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.email}
              </div>
            </div>
          </div>
          <button
            id="btn-logout"
            onClick={handleLogout}
            className="btn btn-icon btn-secondary"
            title="Logout"
            style={{ flexShrink: 0 }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
