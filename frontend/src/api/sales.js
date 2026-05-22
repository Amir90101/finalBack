import client from './client'

export const getSales = (params) => client.get('/api/sales', { params })
export const createSale = (data) => client.post('/api/sales', data)
