import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, CheckCircle, XCircle, Clock, Cpu, BarChart2, List, Server, AlertTriangle } from 'lucide-react';
import { metricsAPI, workersAPI, projectsAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatCard from '../components/StatCard';
import WorkerCard from '../components/WorkerCard';
import QueueCard from '../components/QueueCard';
import LoadingSpinner from '../components/LoadingSpinner';
import Topbar from '../components/Topbar';

export default function DashboardPage() {
  const [metrics, setMetrics] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      const [m, w, projects] = await Promise.all([
        metricsAPI.overview(),
        workersAPI.list(),
        projectsAPI.list(),
      ]);

      setMetrics(m.data);
      setWorkers(w.data || []);

      // Gather all queues from all projects
      if (projects.data?.length > 0) {
        const queueResults = await Promise.all(
          projects.data.slice(0, 3).map(p => projectsAPI.getQueues(p.id))
        );
        const allQueues = queueResults.flatMap(r => r.data || []);
        setQueues(allQueues.slice(0, 6));
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000); // Poll every 15s
    return () => clearInterval(interval);
  }, [fetchData]);

  // Real-time updates via WebSocket
  useEffect(() => {
    if (!socket) return;
    const handler = () => fetchData();
    socket.on('job:status', handler);
    return () => socket.off('job:status', handler);
  }, [socket, fetchData]);

  if (loading) return <LoadingSpinner text="Loading dashboard..." />;

  const jobs = metrics?.jobs || {};

  return (
    <>
      <Topbar
        title="Dashboard"
        subtitle="System overview & live status"
        onRefresh={fetchData}
        loading={loading}
      />
      <div className="page-content">
        {/* Stats Grid */}
        <div className="stats-grid">
          <StatCard
            icon={<Activity size={20} />}
            label="Running Jobs"
            value={jobs.running ?? 0}
            color="var(--color-success)"
          />
          <StatCard
            icon={<Clock size={20} />}
            label="Queued Jobs"
            value={jobs.queued ?? 0}
            color="var(--color-info)"
          />
          <StatCard
            icon={<CheckCircle size={20} />}
            label="Completed"
            value={jobs.completed ?? 0}
            color="#6ee7b7"
          />
          <StatCard
            icon={<XCircle size={20} />}
            label="Failed"
            value={(jobs.failed ?? 0) + (jobs.dead ?? 0)}
            color="var(--color-danger)"
          />
          <StatCard
            icon={<List size={20} />}
            label="Active Queues"
            value={metrics?.queues?.active ?? 0}
            color="var(--color-purple)"
          />
          <StatCard
            icon={<Server size={20} />}
            label="Active Workers"
            value={metrics?.workers?.active ?? 0}
            color="var(--color-warning)"
          />
          <StatCard
            icon={<BarChart2 size={20} />}
            label="Success Rate"
            value={`${metrics?.successRate ?? 0}%`}
            color="var(--color-success)"
          />
          <StatCard
            icon={<AlertTriangle size={20} />}
            label="DLQ Count"
            value={metrics?.dlq?.count ?? 0}
            color="var(--color-danger)"
            onClick={() => navigate('/dlq')}
          />
        </div>

        {/* Workers Section */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div className="page-header" style={{ marginBottom: '0.875rem' }}>
            <div>
              <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Workers</h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                {workers.filter(w => !w.isStale).length} of {workers.length} online
              </p>
            </div>
            <button
              id="btn-view-all-workers"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/workers')}
            >
              View All
            </button>
          </div>

          {workers.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
              <Server size={32} style={{ margin: '0 auto 0.75rem', opacity: 0.4 }} />
              <div>No workers running. Start the backend server to activate workers.</div>
            </div>
          ) : (
            <div className="cards-grid">
              {workers.slice(0, 3).map(w => <WorkerCard key={w.id} worker={w} />)}
            </div>
          )}
        </div>

        {/* Queues Section */}
        <div>
          <div className="page-header" style={{ marginBottom: '0.875rem' }}>
            <div>
              <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Recent Queues</h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>{queues.length} queues loaded</p>
            </div>
            <button
              id="btn-view-all-queues"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/queues')}
            >
              View All
            </button>
          </div>

          {queues.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
              <List size={32} style={{ margin: '0 auto 0.75rem', opacity: 0.4 }} />
              <div>No queues yet. <span style={{ color: 'var(--color-accent)', cursor: 'pointer' }} onClick={() => navigate('/projects')}>Create a project</span> to get started.</div>
            </div>
          ) : (
            <div className="cards-grid">
              {queues.map(q => <QueueCard key={q.id} queue={q} onUpdate={fetchData} />)}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
