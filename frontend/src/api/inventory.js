import client from './client'

export const getInventory = (params) => client.get('/api/inventory', { params })
// Upsert: increments quantity if record exists, creates it if not
export const createInventory = (data) => client.post('/api/inventory', data)
// Adjust uses the same upsert POST — positive = add, negative = remove
export const adjustInventory = (data) => client.post('/api/inventory', data)
