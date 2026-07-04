import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, List, Trash2, ArrowLeft } from 'lucide-react';
import { projectsAPI, queuesAPI } from '../services/api';
import Topbar from '../components/Topbar';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import QueueCard from '../components/QueueCard';
import toast from 'react-hot-toast';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    priority: 5,
    concurrencyLimit: 5,
    retryPolicy: {
      maxRetries: 3,
      strategy: 'exponential',
      baseDelayMs: 5000,
      maxDelayMs: 300000,
    }
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [pRes, qRes] = await Promise.all([
        projectsAPI.get(id),
        projectsAPI.getQueues(id)
      ]);
      setProject(pRes.data);
      setQueues(qRes.data || []);
    } catch (err) {
      toast.error(err.message);
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleCreateQueue(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await queuesAPI.create(id, form);
      toast.success('Queue created!');
      setShowCreate(false);
      setForm({
        name: '',
        description: '',
        priority: 5,
        concurrencyLimit: 5,
        retryPolicy: {
          maxRetries: 3,
          strategy: 'exponential',
          baseDelayMs: 5000,
          maxDelayMs: 300000,
        }
      });
      fetchData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSpinner text="Loading project details..." />;

  return (
    <>
      <Topbar
        title={project?.name}
        subtitle={project?.description || 'Project dashboard'}
        onRefresh={fetchData}
        loading={loading}
        actions={
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/projects')}>
              <ArrowLeft size={14} /> Back
            </button>
            <button id="btn-create-queue" className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
              <Plus size={15} /> New Queue
            </button>
          </div>
        }
      />
      <div className="page-content">
        {queues.length === 0 ? (
          <EmptyState
            title="No queues yet"
            description="Create a queue to begin organizing background jobs."
            action={
              <button id="btn-create-queue-empty" className="btn btn-primary" onClick={() => setShowCreate(true)}>
                <Plus size={15} /> Create Queue
              </button>
            }
          />
        ) : (
          <div className="cards-grid">
            {queues.map(q => (
              <QueueCard key={q.id} queue={q} onUpdate={fetchData} />
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create New Queue">
        <form onSubmit={handleCreateQueue} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Queue Name *</label>
            <input
              id="input-queue-name"
              className="form-input"
              placeholder="e.g. video-transcoding"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <input
              id="input-queue-desc"
              className="form-input"
              placeholder="What this queue processes"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Priority (1-10) *</label>
              <input
                id="input-queue-priority"
                type="number"
                min="1"
                max="10"
                className="form-input"
                value={form.priority}
                onChange={e => setForm(f => ({ ...f, priority: parseInt(e.target.value) }))}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Concurrency Limit *</label>
              <input
                id="input-queue-concurrency"
                type="number"
                min="1"
                max="100"
                className="form-input"
                value={form.concurrencyLimit}
                onChange={e => setForm(f => ({ ...f, concurrencyLimit: parseInt(e.target.value) }))}
                required
              />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Retry Policy</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label">Max Retries</label>
                <input
                  id="input-queue-retries"
                  type="number"
                  min="0"
                  max="10"
                  className="form-input"
                  value={form.retryPolicy.maxRetries}
                  onChange={e => setForm(f => ({
                    ...f,
                    retryPolicy: { ...f.retryPolicy, maxRetries: parseInt(e.target.value) }
                  }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Strategy</label>
                <select
                  id="select-queue-strategy"
                  className="form-input"
                  value={form.retryPolicy.strategy}
                  onChange={e => setForm(f => ({
                    ...f,
                    retryPolicy: { ...f.retryPolicy, strategy: e.target.value }
                  }))}
                >
                  <option value="fixed">Fixed Delay</option>
                  <option value="linear">Linear Backoff</option>
                  <option value="exponential">Exponential Backoff</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Base Delay (ms)</label>
                <input
                  id="input-queue-base-delay"
                  type="number"
                  min="500"
                  step="500"
                  className="form-input"
                  value={form.retryPolicy.baseDelayMs}
                  onChange={e => setForm(f => ({
                    ...f,
                    retryPolicy: { ...f.retryPolicy, baseDelayMs: parseInt(e.target.value) }
                  }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Max Delay (ms)</label>
                <input
                  id="input-queue-max-delay"
                  type="number"
                  min="5000"
                  step="5000"
                  className="form-input"
                  value={form.retryPolicy.maxDelayMs}
                  onChange={e => setForm(f => ({
                    ...f,
                    retryPolicy: { ...f.retryPolicy, maxDelayMs: parseInt(e.target.value) }
                  }))}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
            <button id="btn-save-queue" type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create Queue'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
