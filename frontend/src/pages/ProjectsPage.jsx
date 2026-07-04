import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderOpen, Trash2 } from 'lucide-react';
import { projectsAPI } from '../services/api';
import Topbar from '../components/Topbar';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      const res = await projectsAPI.list();
      setProjects(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await projectsAPI.create(form);
      toast.success('Project created!');
      setShowCreate(false);
      setForm({ name: '', description: '' });
      fetchProjects();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    try {
      await projectsAPI.delete(deleting.id);
      toast.success('Project deleted');
      setDeleting(null);
      fetchProjects();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <>
      <Topbar
        title="Projects"
        subtitle="Manage your job scheduling projects"
        onRefresh={fetchProjects}
        loading={loading}
        actions={
          <button id="btn-create-project" className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
            <Plus size={15} /> New Project
          </button>
        }
      />
      <div className="page-content">
        {loading ? (
          <LoadingSpinner text="Loading projects..." />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Create your first project to start scheduling jobs."
            action={
              <button id="btn-create-project-empty" className="btn btn-primary" onClick={() => setShowCreate(true)}>
                <Plus size={15} /> Create Project
              </button>
            }
          />
        ) : (
          <div className="cards-grid">
            {projects.map(project => (
              <div
                key={project.id}
                className="card"
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/projects/${project.id}`)}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10,
                      background: 'rgba(79,70,229,0.15)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: '1px solid rgba(79,70,229,0.25)',
                    }}>
                      <FolderOpen size={19} color="var(--color-accent)" />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1rem' }}>{project.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '1px' }}>
                        {project.createdAt ? format(new Date(project.createdAt), 'MMM d, yyyy') : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    id={`btn-delete-project-${project.id}`}
                    className="btn btn-icon btn-danger btn-sm"
                    onClick={e => { e.stopPropagation(); setDeleting(project); }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {project.description && (
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '1rem', lineHeight: 1.5 }}>
                    {project.description}
                  </p>
                )}

                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', borderTop: '1px solid var(--color-border)', paddingTop: '0.75rem' }}>
                  Click to view queues →
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create New Project">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Project Name *</label>
            <input
              id="input-project-name"
              className="form-input"
              placeholder="e.g. Email Notifications"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              id="input-project-desc"
              className="form-input"
              placeholder="What is this project for?"
              rows={3}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              style={{ resize: 'vertical' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
            <button id="btn-save-project" type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Project"
        message={`Are you sure you want to delete "${deleting?.name}"? All queues and jobs in this project will also be removed.`}
        confirmLabel="Delete Project"
        danger
      />
    </>
  );
}
