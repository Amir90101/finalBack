import client from './client'

export const register = (data) => client.post('/api/auth/register', data)
export const registerUser = (data) => client.post('/api/auth/register-user', data)
export const login = (data) => client.post('/api/auth/login', data)
export const logout = (refreshToken) => client.post('/api/auth/logout', { refreshToken })
export const refresh = (refreshToken) => client.post('/api/auth/refresh', { refreshToken })
export const forgotPassword = (data) => client.post('/api/auth/forgot-password', data)
export const resetPassword = (data) => client.post('/api/auth/reset-password', data)
export const getMe = () => client.get('/api/auth/me')
