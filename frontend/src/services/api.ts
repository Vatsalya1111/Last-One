/** Thin fetch wrapper for the FastAPI backend. */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

let token: string | null = null;
export const setApiToken = (t: string | null) => {
  token = t;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Network-level failure (backend unreachable) — callers fall back to offline mode. */
export class NetworkError extends Error {}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: ctrl.signal,
    });
  } catch {
    throw new NetworkError('Backend unreachable');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  // Gateway errors mean a proxy is up but the backend behind it is not (dev proxy, cold start).
  if (res.status === 502 || res.status === 503 || res.status === 504) throw new NetworkError(`Backend unavailable (${res.status})`);
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // A static host (e.g. Vercel without a backend) answers /api with HTML.
    throw new NetworkError('Backend returned non-JSON');
  }
  const detail = (data as { detail?: unknown } | null)?.detail;
  // Our backend always sends JSON, and a reason with every error. Anything else comes from a static host:
  // Vercel without the backend answers a POST with an empty 405.
  if (data === null || (!res.ok && detail === undefined)) throw new NetworkError(`Not the game's backend (${res.status})`);
  if (!res.ok) {
    const msg = Array.isArray(detail)
      ? (detail[0] as { msg?: string })?.msg ?? 'Invalid input'
      : typeof detail === 'string'
        ? detail
        : res.statusText;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

/** True when accounts and cloud saves work. Allows for a server that has to wake up first. */
export async function checkHealth(): Promise<boolean> {
  try {
    const r = await api<{ status: string }>('/api/health', { timeoutMs: 7000 });
    return r?.status === 'ok';
  } catch {
    return false;
  }
}
