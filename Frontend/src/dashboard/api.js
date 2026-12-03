async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'include',
    ...options,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Request failed.')
  return data
}

async function post(path, payload) {
  const isFormData = payload instanceof FormData
  return request(path, {
    method: 'POST',
    ...(isFormData ? {} : { headers: { 'Content-Type': 'application/json' } }),
    body: isFormData ? payload : JSON.stringify(payload),
  })
}

async function get(path) {
  return request(path)
}

async function del(path) {
  return request(path, { method: 'DELETE' })
}

export const api = { post, get, del }
