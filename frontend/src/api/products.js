import client from './client'

export const getProducts = (params) => client.get('/api/products', { params })
export const getProduct = (id) => client.get(`/api/products/${id}`)
export const createProduct = (data) => client.post('/api/products', data)
export const updateProduct = (id, data) => client.patch(`/api/products/${id}`, data)
export const deleteProduct = (id) => client.delete(`/api/products/${id}`)
export const uploadProductImage = (file) => {
  const fd = new FormData()
  fd.append('image', file)
  return client.post('/api/products/upload-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
}
