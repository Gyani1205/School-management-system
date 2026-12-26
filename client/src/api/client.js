import axios from 'axios';

export const api = axios.create({ baseURL: '/api' });

export const tokenStore = {
  get: () => localStorage.getItem('token'),
  set: (token) => localStorage.setItem('token', token),
  clear: () => localStorage.removeItem('token'),
};

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errorMessage = (error) =>
  error.response?.data?.error || 'Could not reach the server. Check that the API is running.';
