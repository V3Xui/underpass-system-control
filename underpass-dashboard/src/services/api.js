export const API_URL = import.meta.env.VITE_API_URL

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`)
  }
  return data
}

export const underpassApi = {
  getTelemetry: () => request('/api/telemetry'),
  sendCommand: (payload) =>
    request('/api/command', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}