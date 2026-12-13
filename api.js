export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch((import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Could not reach the server'), { status: res.status });
  return data;
}
