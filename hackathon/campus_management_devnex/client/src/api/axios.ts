import axios from 'axios';

/**
 * Shared Axios instance pointing at "/api" (proxied in vite.config.ts).
 */
export const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export default apiClient;
