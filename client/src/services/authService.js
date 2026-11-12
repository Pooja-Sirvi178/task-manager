// client/src/services/authService.js
import api, { unwrap } from './api';

export const register = (body) => api.post('/auth/register', body).then(unwrap);
export const login = (body) => api.post('/auth/login', body).then(unwrap);
export const logout = () => api.post('/auth/logout');