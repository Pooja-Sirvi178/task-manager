// client/src/services/taskService.js
import api, { unwrap } from './api';

export const list = (params) => api.get('/tasks', { params }).then(unwrap);
export const create = (body) => api.post('/tasks', body).then(unwrap);
export const update = (id, body) => api.patch(`/tasks/${id}`, body).then(unwrap);
export const remove = (id) => api.delete(`/tasks/${id}`).then(unwrap);