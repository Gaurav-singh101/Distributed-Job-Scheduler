import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Topbar from '../components/Topbar';
import { Settings, User, Shield, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';

export default function SettingsPage() {
  const { user, userProfile } = useAuth();
  const [displayName, setDisplayName] = useState(userProfile?.displayName || user?.displayName || '');
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.updateProfile({ displayName });
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Topbar
        title="Settings"
        subtitle="Manage profiles, security, and integration preferences"
      />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '640px' }}>
        
        {/* Profile Card */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <User size={18} color="var(--color-accent)" /> User Profile
          </h2>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                className="form-input"
                value={user?.email || ''}
                disabled
                style={{ opacity: 0.6, cursor: 'not-allowed' }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                id="input-settings-name"
                className="form-input"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                required
              />
            </div>
            <button id="btn-save-settings" type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* Roles / Organization permissions */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={18} color="var(--color-accent)" /> Role & Access
          </h2>
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: 'rgba(99,102,241,0.12)',
              display: 'flex', alignItems: 'center', justifyCenter: 'center',
              color: 'var(--color-accent)', flexShrink: 0
            }}>
              <Shield size={16} style={{ margin: 'auto' }} />
            </div>
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Role: {userProfile?.role || 'owner'}</div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                You have full management access to create projects, configure job queues, claim runs, and requeue tasks.
              </p>
            </div>
          </div>
        </div>

        {/* Integration details */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Info size={18} color="var(--color-accent)" /> System Environment
          </h2>
          <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div>Database Instance: <code style={{ color: 'var(--color-success)' }}>Cloud Firestore NoSQL</code></div>
            <div>Auth Provider: <code style={{ color: 'var(--color-success)' }}>Firebase Authentication</code></div>
            <div>WS Protocol: <code style={{ color: 'var(--color-success)' }}>Engine.IO / Socket.IO v4</code></div>
          </div>
        </div>

      </div>
    </>
  );
}
