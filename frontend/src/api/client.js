
const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('lifewise_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('lifewise_token', token);
  } else {
    localStorage.removeItem('lifewise_token');
  }
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setToken(null);
    if (
      !window.location.pathname.startsWith('/login') &&
      !window.location.pathname.startsWith('/register') &&
      window.location.pathname !== '/'
    ) {
      window.location.href = '/login';
    }
  }

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;

    if (contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({}));

      if (typeof data.detail === 'string') {
        errMsg = data.detail;
      } else if (Array.isArray(data.detail)) {
        errMsg = data.detail
          .map((d) => d.msg || JSON.stringify(d))
          .join('; ');
      }
    } else {
      errMsg = (await res.text().catch(() => '')) || errMsg;
    }

    throw new Error(errMsg);
  }

  if (contentType.includes('application/json')) {
    return res.json();
  }

  return res;
}
