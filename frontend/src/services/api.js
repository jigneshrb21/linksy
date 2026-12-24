import { getClient } from '../auth';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

async function request(path, options = {}) {
  let response;
  const client = await getClient();
  const token = client && (await client.auth.getSession()).data.session?.access_token;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Unable to reach Linksy. Check your connection and try again.');
  }

  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : await response.text().catch(() => '');

  if (!response.ok) {
    const message = typeof data === 'object' && data?.error
        ? data.error
        : `Request failed (${response.status}). Please try again.`;
    throw new Error(message);
  }
  return data;
}

export function shortenUrl({ originalUrl, customAlias, expiryDate }) {
  return request('/api/shorten', {
    method: 'POST',
    body: JSON.stringify({
      originalUrl,
      ...(customAlias ? { customAlias } : {}),
      ...(expiryDate ? { expiryDate } : {}),
    }),
  });
}

export function getUrls() {
  return request('/api/urls');
}

export function deleteUrl(shortCode) {
  return request(`/api/urls/${encodeURIComponent(shortCode)}`, { method: 'DELETE' });
}