import client from './client'

export const getLocations = (params) => client.get('/api/locations', { params })
export const getLocation = (id) => client.get(`/api/locations/${id}`)
export const createLocation = (data) => client.post('/api/locations', data)
export const updateLocation = (id, data) => client.patch(`/api/locations/${id}`, data)
export const deleteLocation = (id) => client.delete(`/api/locations/${id}`)
