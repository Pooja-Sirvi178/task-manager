// client/src/services/userService.js
import api, { unwrap } from './api';

export const list = (params) => api.get('/users', { params }).then(unwrap);
export const changeRole = (id, role) => api.patch(`/users/${id}/role`, { role }).then(unwrap);
export const directory = (search) =>
  api.get('/users/directory', { params: search ? { search } : {} }).then((res) => unwrap(res).users);