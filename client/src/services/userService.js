// client/src/services/userService.js
import api, { unwrap } from './api';

export const list = (params) => api.get('/users', { params }).then(unwrap);
export const create = (body) => api.post('/users', body).then(unwrap);
export const update = (id, body) => api.patch(`/users/${id}`, body).then(unwrap);
export const changeRole = (id, role) => api.patch(`/users/${id}/role`, { role }).then(unwrap);
export const setActive = (id, isActive) => api.patch(`/users/${id}/status`, { isActive }).then(unwrap);
export const remove = (id) => api.delete(`/users/${id}`).then(unwrap);
export const directory = (search) =>
  api.get('/users/directory', { params: search ? { search } : {} }).then((res) => unwrap(res).users);