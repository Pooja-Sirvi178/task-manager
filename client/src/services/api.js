// client/src/services/api.js
import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL;
if (!baseURL) throw new Error('VITE_API_URL is missing. Create client/.env (see .env.example)');

// The access token lives only in memory: gone on reload, never in localStorage
let accessToken = null;
let onAuthFailure = () => {};

export const setAccessToken = (token) => { accessToken = token; };
export const setAuthFailureHandler = (fn) => { onAuthFailure = fn; };
export const unwrap = (res) => res.data.data; // our API always answers { success, message, data }

const api = axios.create({ baseURL, withCredentials: true }); // withCredentials sends the cookie

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Only ONE refresh request at a time; everyone who needs it shares the same promise
let refreshPromise = null;
export const refreshSession = () => {
  if (!refreshPromise) {
    // Plain axios (not "api") so this call can never trigger the interceptor below
    refreshPromise = axios
      .post(`${baseURL}/auth/refresh`, null, { withCredentials: true })
      .then((res) => {
        const data = unwrap(res);
        accessToken = data.accessToken;
        return data; // { user, accessToken }
      })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const isAuthRoute = original?.url?.startsWith('/auth/');

    // Access token expired: refresh once, then repeat the original request
    if (status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;
      try {
        await refreshSession();
        return api(original); // the request interceptor adds the new token
      } catch {
        setAccessToken(null);
        onAuthFailure(); // session is really over: AuthContext sends the user to login
      }
    }
    return Promise.reject(error);
  }
);

export default api;