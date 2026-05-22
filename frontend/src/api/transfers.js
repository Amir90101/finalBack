import client from './client'

export const getTransfers = (params) => client.get('/api/transfers', { params })
export const getTransfer = (id) => client.get(`/api/transfers/${id}`)
export const createTransfer = (data) => client.post('/api/transfers', data)
export const completeTransfer = (id) => client.patch(`/api/transfers/${id}/complete`)
export const cancelTransfer = (id) => client.patch(`/api/transfers/${id}/cancel`)
