import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TOKEN_KEY = 'primefit.token';

export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable: session lasts until reload */
    }
  },
};

// Proof that this browser passed an email code. Kept after sign-out so the browser stays trusted.
const DEVICE_KEY = 'primefit.device';
export const deviceStore = {
  get() {
    try {
      return localStorage.getItem(DEVICE_KEY);
    } catch {
      return null;
    }
  },
  set(value) {
    try {
      if (value) localStorage.setItem(DEVICE_KEY, value);
      else localStorage.removeItem(DEVICE_KEY);
    } catch {
      /* storage unavailable: this browser will be asked for a code next time */
    }
  },
};

export const api = axios.create({ baseURL: `${baseURL}/api`, timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.startsWith('/auth/')) onUnauthorized();
    return Promise.reject(err);
  },
);

// Turns any axios error into a sentence the interface can show.
export function errorMessage(err, fallback = 'Something went wrong. Try again.') {
  if (!err) return fallback;
  if (err.response?.data?.error) return err.response.data.error;
  if (err.code === 'ECONNABORTED') return 'The server took too long to answer. The free server may be waking up; try again in a moment.';
  if (err.message === 'Network Error') return 'Cannot reach the server. Check your connection and try again.';
  return fallback;
}
