import { useState, useEffect, useCallback } from 'react';
import { workersAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import Topbar from '../components/Topbar';
import WorkerCard from '../components/WorkerCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { Server } from 'lucide-react';

export default function WorkersPage() {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();

  const fetchWorkers = useCallback(async () => {
    try {
      const res = await workersAPI.list();
      setWorkers(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkers();
    const interval = setInterval(fetchWorkers, 10000);
    return () => clearInterval(interval);
  }, [fetchWorkers]);

  // Real-time worker activity updates via ws
  useEffect(() => {
    if (!socket) return;
    const handler = () => fetchWorkers();
    socket.on('job:status', handler);
    return () => socket.off('job:status', handler);
  }, [socket, fetchWorkers]);

  return (
    <>
      <Topbar
        title="Workers Monitoring"
        subtitle="Manage and monitor distributed processing worker nodes"
        onRefresh={fetchWorkers}
        loading={loading}
      />
      <div className="page-content">
        {loading && workers.length === 0 ? (
          <LoadingSpinner text="Loading worker nodes..." />
        ) : workers.length === 0 ? (
          <EmptyState
            title="No workers online"
            description="Start the backend service script to register a local worker engine."
          />
        ) : (
          <div>
            <div className="cards-grid">
              {workers.map(w => (
                <WorkerCard key={w.id} worker={w} />
              ))}
            </div>
            
            <div className="card" style={{ marginTop: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <Server size={18} color="var(--color-accent)" />
                <h3 style={{ fontSize: '0.9375rem', fontWeight: 600 }}>Worker Architecture</h3>
              </div>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                Workers run on individual hosts and register themselves with the platform. They issue a heartbeat every 10 seconds.
                If a worker misses its heartbeat for more than 30 seconds, it is marked as <span style={{ color: 'var(--color-danger)' }}>stale/offline</span>.
                Any job claimed by an offline worker will eventually be reclaimed or moved back to the queue.
              </p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
