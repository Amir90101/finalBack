import client from './client'

export const getUsers = (params) => client.get('/api/users', { params })
export const inviteUser = (data) => client.post('/api/users/invite', data)
export const updateUser = (id, data) => client.patch(`/api/users/${id}`, data)
