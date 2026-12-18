// ---------------------------------------------------------------------------
// The one Axios instance used by the whole app
// ---------------------------------------------------------------------------
// - baseURL comes from VITE_API_URL (see frontend/.env)
// - withCredentials sends the HTTP-only login cookie; JavaScript never sees the token
// - X-Requested-With is required by the API for every change (CSRF protection)
// - Errors are turned into normal Error objects with a friendly message
// ---------------------------------------------------------------------------
import axios from 'axios'

const api = axios.create({
  // Production builds default to same-origin /api (proxied to the API by vercel.json)
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api'),
  withCredentials: true,
  timeout: 20000,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
})

/** An Error carrying the API's error code, status and field messages */
export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

api.interceptors.response.use(
  // Our API wraps payloads as { success, data, meta } — hand back just that object
  (response) => response.data,
  (error) => {
    const status = error.response?.status
    const body = error.response?.data?.error
    let message = body?.message
    if (!message) {
      message = error.code === 'ECONNABORTED' ? 'The server took too long to respond. Please try again.' : 'Can’t reach the server. Check your connection and try again.'
    }
    // A 401 on any request except the login form itself means the session ended
    if (status === 401 && !error.config?.url?.startsWith('/auth/')) {
      window.dispatchEvent(new Event('shiftly:unauthorized'))
    }
    return Promise.reject(new ApiError(message, { status, code: body?.code, details: body?.details }))
  }
)

/** Fetch every page of a paginated list endpoint, e.g. fetchAll('/shifts', { from, to }) */
export async function fetchAll(path, params = {}) {
  const limit = 500
  let page = 1
  let rows = []
  for (;;) {
    const res = await api.get(path, { params: { ...params, page, limit } })
    rows = rows.concat(res.data)
    if (!res.meta || page >= res.meta.totalPages) return rows
    page += 1
  }
}

export default api
