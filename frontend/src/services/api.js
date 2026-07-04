import axios from 'axios';
import { auth } from '../config/firebase';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
});

// Attach Firebase ID token to every request
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.error || error.message || 'Something went wrong';
    return Promise.reject(new Error(message));
  }
);

// ─── Auth ───────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

// ─── Projects ────────────────────────────────────────────────────────────────
export const projectsAPI = {
  list: (params) => api.get('/projects', { params }),
  create: (data) => api.post('/projects', data),
  get: (id) => api.get(`/projects/${id}`),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  getQueues: (id) => api.get(`/projects/${id}/queues`),
};

// ─── Queues ───────────────────────────────────────────────────────────────────
export const queuesAPI = {
  create: (projectId, data) => api.post(`/projects/${projectId}/queues`, data),
  get: (id) => api.get(`/queues/${id}`),
  update: (id, data) => api.put(`/queues/${id}`, data),
  pause: (id) => api.post(`/queues/${id}/pause`),
  resume: (id) => api.post(`/queues/${id}/resume`),
  delete: (id) => api.delete(`/queues/${id}`),
};

// ─── Jobs ─────────────────────────────────────────────────────────────────────
export const jobsAPI = {
  list: (queueId, params) => api.get(`/queues/${queueId}/jobs`, { params }),
  create: (queueId, data) => api.post(`/queues/${queueId}/jobs`, data),
  get: (id) => api.get(`/jobs/${id}`),
  cancel: (id) => api.delete(`/jobs/${id}`),
  retry: (id) => api.post(`/jobs/${id}/retry`),
  getLogs: (id, params) => api.get(`/jobs/${id}/logs`, { params }),
  getExecutions: (id) => api.get(`/jobs/${id}/executions`),
  getRetryHistory: (id) => api.get(`/jobs/${id}/retry-history`),
};

// ─── Workers ──────────────────────────────────────────────────────────────────
export const workersAPI = {
  list: () => api.get('/workers'),
  get: (id) => api.get(`/workers/${id}`),
};

// ─── DLQ ─────────────────────────────────────────────────────────────────────
export const dlqAPI = {
  list: (params) => api.get('/dlq', { params }),
  requeue: (id) => api.post(`/dlq/${id}/requeue`),
  discard: (id) => api.delete(`/dlq/${id}`),
};

// ─── Metrics ──────────────────────────────────────────────────────────────────
export const metricsAPI = {
  overview: () => api.get('/metrics/overview'),
  queue: (id) => api.get(`/metrics/queues/${id}`),
};

export default api;
