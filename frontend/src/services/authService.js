// Authentication requests (the cookie is set and cleared by the server)
import api from './api'

export const getMe = () => api.get('/auth/me').then((r) => r.data)
export const login = (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data)
export const logout = () => api.post('/auth/logout')
export const register = (data) => api.post('/auth/register', data).then((r) => r.data)
export const verifyEmail = (email, code) => api.post('/auth/verify-email', { email, code }).then((r) => r.data)
export const resendOtp = (email) => api.post('/auth/resend-otp', { email }).then((r) => r.data)
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data)
export const resetPassword = (token, password) => api.post('/auth/reset-password', { token, password }).then((r) => r.data)
export const acceptInvite = (token, password) => api.post('/auth/accept-invite', { token, password }).then((r) => r.data)
export const changePassword = (currentPassword, newPassword) => api.post('/auth/change-password', { currentPassword, newPassword })
