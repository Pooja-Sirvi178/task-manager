// client/src/services/projectService.js
import api, { unwrap } from './api';

export const list = (params) => api.get('/projects', { params }).then(unwrap);
export const get = (id) => api.get(`/projects/${id}`).then(unwrap);
export const create = (body) => api.post('/projects', body).then(unwrap);
export const update = (id, body) => api.patch(`/projects/${id}`, body).then(unwrap);
export const remove = (id) => api.delete(`/projects/${id}`).then(unwrap);
export const addMember = (id, userId) => api.post(`/projects/${id}/members`, { userId }).then(unwrap);
export const removeMember = (id, userId) => api.delete(`/projects/${id}/members/${userId}`).then(unwrap);