import { useState, useEffect, useCallback } from 'react';
import { projectsAPI } from '../services/api';
import Topbar from '../components/Topbar';
import QueueCard from '../components/QueueCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import toast from 'react-hot-toast';

export default function QueuesPage() {
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAllQueues = useCallback(async () => {
    try {
      setLoading(true);
      const res = await projectsAPI.list();
      if (res.data?.length > 0) {
        const queueResults = await Promise.all(
          res.data.map(p => projectsAPI.getQueues(p.id))
        );
        const allQueues = queueResults.flatMap(r => r.data || []);
        setQueues(allQueues);
      } else {
        setQueues([]);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllQueues();
  }, [fetchAllQueues]);

  return (
    <>
      <Topbar
        title="All Queues"
        subtitle="Monitors and controls for all job queues"
        onRefresh={fetchAllQueues}
        loading={loading}
      />
      <div className="page-content">
        {loading ? (
          <LoadingSpinner text="Loading all queues..." />
        ) : queues.length === 0 ? (
          <EmptyState
            title="No queues found"
            description="Go to a project to create your first queue."
          />
        ) : (
          <div className="cards-grid">
            {queues.map(q => (
              <QueueCard key={q.id} queue={q} onUpdate={fetchAllQueues} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
