import client from './client'

export const getSuppliers = (params) => client.get('/api/suppliers', { params })
export const createSupplier = (data) => client.post('/api/suppliers', data)
export const updateSupplier = (id, data) => client.patch(`/api/suppliers/${id}`, data)
export const deleteSupplier = (id) => client.delete(`/api/suppliers/${id}`)
export const addSupplierProduct = (id, data) => client.post(`/api/suppliers/${id}/products`, data)
