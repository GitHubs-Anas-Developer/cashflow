import axios from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('cf_access_token');
    const workspaceId = localStorage.getItem('cf_workspace_id');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (workspaceId) {
      config.headers['x-workspace-id'] = workspaceId;
    }
  }
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry && !original?.url?.includes('/auth/')) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push((token) => {
            if (token) {
              original.headers.Authorization = `Bearer ${token}`;
              resolve(api(original));
            } else {
              reject(error);
            }
          });
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshToken =
          typeof window !== 'undefined' ? localStorage.getItem('cf_refresh_token') : null;
        const res = await axios.post(
          `${API_BASE}/auth/refresh`,
          { refreshToken },
          { withCredentials: true }
        );
        const newAccess = res.data?.data?.accessToken;
        const newRefresh = res.data?.data?.refreshToken;
        if (newAccess && typeof window !== 'undefined') {
          localStorage.setItem('cf_access_token', newAccess);
          if (newRefresh) localStorage.setItem('cf_refresh_token', newRefresh);
          pendingQueue.forEach((cb) => cb(newAccess));
          pendingQueue = [];
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        }
      } catch {
        pendingQueue.forEach((cb) => cb(null));
        pendingQueue = [];
        if (typeof window !== 'undefined') {
          localStorage.removeItem('cf_access_token');
          localStorage.removeItem('cf_refresh_token');
        }
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
