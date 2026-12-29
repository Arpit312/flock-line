'use client';

export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
export const WS_BASE = import.meta.env.VITE_WS_URL ?? API_BASE;

const TOKEN_KEY = 'flockline_access_token';
const ACTIVE_FARM_KEY = 'flockline_active_farm_id';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export function getActiveFarmId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACTIVE_FARM_KEY);
}

export function setActiveFarmId(id: string | null) {
  if (typeof window === 'undefined') return;
  if (id) window.localStorage.setItem(ACTIVE_FARM_KEY, id);
  else window.localStorage.removeItem(ACTIVE_FARM_KEY);
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  messageHi?: string;
  constructor(status: number, code: string, messageEn: string, messageHi?: string) {
    super(messageEn);
    this.status = status;
    this.code = code;
    this.messageHi = messageHi;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Cannot reach the API server. Make sure the backend is running on port 4000.',
      'API सर्वर से कनेक्शन नहीं हो पाया। कृपया सुनिश्चित करें कि बैकएंड चल रहा है।',
    );
  }

  if (
    res.status === 401 &&
    path !== '/api/v1/auth/refresh' &&
    path !== '/api/v1/auth/otp/verify' &&
    path !== '/api/v1/auth/login' &&
    path !== '/api/v1/auth/register'
  ) {
    // Attempt silent refresh once
    try {
      const r = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (r.ok) {
        const data = await r.json();
        if (data.accessToken) {
          setAccessToken(data.accessToken);
          headers.set('Authorization', `Bearer ${data.accessToken}`);
          res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
        }
      }
    } catch {
      // fall through
    }
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const errJson = await res.json();
      const e = errJson?.error;
      throw new ApiClientError(
        res.status,
        e?.code ?? 'ERROR',
        e?.messageEn ?? 'Request failed',
        e?.messageHi,
      );
    }
    throw new ApiClientError(res.status, 'ERROR', `HTTP ${res.status}`);
  }

  if (contentType.includes('text/csv')) {
    return (await res.text()) as unknown as T;
  }
  return res.json();
}
