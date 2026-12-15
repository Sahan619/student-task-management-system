import API_URL from '../../api';
export async function request(path, { method = 'GET', body, signal, onLogout } = {}) {
    const response = await fetch(API_URL + path, { method, signal, headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (response.status === 401) { onLogout?.(); throw new Error('Session expired. Sign in again.'); }
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || `Request failed (${response.status})`);
    if (data === null) throw new Error('Unexpected API response');
    return data;
}
