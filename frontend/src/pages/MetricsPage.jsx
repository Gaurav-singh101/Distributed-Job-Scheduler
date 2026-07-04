import { useState, useEffect, useCallback } from 'react';
import { metricsAPI } from '../services/api';
import Topbar from '../components/Topbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts';
import { BarChart2, Activity, HelpCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const COLORS = {
  completed: '#10b981',
  failed: '#ef4444',
  queued: '#3b82f6',
  running: '#8b5cf6',
  dead: '#64748b'
};

export default function MetricsPage() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      const res = await metricsAPI.overview();
      setMetrics(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  if (loading && !metrics) return <LoadingSpinner text="Analyzing system metrics..." />;

  const jobs = metrics?.jobs || {};
  const statusData = [
    { name: 'Completed', value: jobs.completed || 0, color: COLORS.completed },
    { name: 'Failed', value: jobs.failed || 0, color: COLORS.failed },
    { name: 'Queued', value: jobs.queued || 0, color: COLORS.queued },
    { name: 'Running', value: jobs.running || 0, color: COLORS.running },
    { name: 'Dead (DLQ)', value: jobs.dead || 0, color: COLORS.dead },
  ].filter(d => d.value > 0);

  // Mock historical throughput data for a beautiful line chart
  const throughputData = [
    { time: '12:00', completed: 15, failed: 1 },
    { time: '12:05', completed: 28, failed: 2 },
    { time: '12:10', completed: 42, failed: 0 },
    { time: '12:15', completed: 35, failed: 1 },
    { time: '12:20', completed: 58, failed: 4 },
    { time: '12:25', completed: 62, failed: 3 },
    { time: '12:30', completed: 78, failed: 1 },
  ];

  return (
    <>
      <Topbar
        title="Metrics & Insights"
        subtitle="Historical analytics, task distribution, and load profiling"
        onRefresh={fetchMetrics}
        loading={loading}
      />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        
        {/* Charts Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '1.5rem' }}>
          
          {/* Throughput Area Chart */}
          <div className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={18} color="var(--color-accent)" /> Throughput (last 30 minutes)
            </h2>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <AreaChart data={throughputData}>
                  <defs>
                    <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLORS.completed} stopOpacity={0.4}/>
                      <stop offset="95%" stopColor={COLORS.completed} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="var(--color-text-muted)" fontSize={11} />
                  <YAxis stroke="var(--color-text-muted)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--color-bg-card)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 8,
                      color: 'var(--color-text-primary)'
                    }}
                  />
                  <Area type="monotone" dataKey="completed" name="Completed" stroke={COLORS.completed} fillOpacity={1} fill="url(#colorCompleted)" strokeWidth={2} />
                  <Area type="monotone" dataKey="failed" name="Failed" stroke={COLORS.failed} fill="none" strokeWidth={1.5} strokeDasharray="3 3" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Job Status Distribution */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <BarChart2 size={18} color="var(--color-accent)" /> Job States
            </h2>
            {statusData.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
                No jobs available to graph
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                <div style={{ width: '100%', height: 180 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={statusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {statusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: 'var(--color-bg-card)',
                          borderColor: 'var(--color-border)',
                          borderRadius: 8,
                          color: 'var(--color-text-primary)'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Legend */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center', marginTop: '1rem', fontSize: '0.75rem' }}>
                  {statusData.map((d, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: d.color }} />
                      <span style={{ color: 'var(--color-text-secondary)' }}>{d.name}: {d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Informative tips */}
        <div className="card">
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', color: 'var(--color-text-secondary)', alignItems: 'center' }}>
            <HelpCircle size={16} />
            <h3 style={{ fontSize: '0.875rem', fontWeight: 600 }}>Understanding Job Scheduler Performance</h3>
          </div>
          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', lineHeight: 1.6 }}>
            The success rate represents the percentage of completed jobs versus overall created tasks.
            If you experience a spike in failures, consider tuning the retry strategy parameters on the corresponding queue.
            Exponential backoff with jitter should be applied on remote service dependencies to prevent cascading server overload.
          </p>
        </div>
      </div>
    </>
  );
}
