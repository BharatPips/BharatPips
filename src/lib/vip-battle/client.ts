export interface SafeApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

export async function safeApiFetch<T>(url: string, init?: RequestInit): Promise<SafeApiResult<T>> {
  try {
    const res = await fetch(url, { cache: 'no-store', credentials: 'include', ...init });
    const raw = await res.text().catch(() => '');
    let parsed: unknown = null;
    if (raw.trim()) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const objError =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as { error?: unknown; message?: unknown }).error ?? (parsed as { message?: unknown }).message
          : null;
      const msg = typeof objError === 'string' && objError.trim() ? objError.trim() : `Request failed (${res.status})`;
      return { ok: false, status: res.status, data: null, error: msg };
    }

    if (Array.isArray(parsed)) {
      return { ok: true, status: res.status, data: parsed as unknown as T, error: null };
    }

    if (parsed && typeof parsed === 'object') {
      const obj = parsed as { ok?: unknown; error?: unknown };
      if (obj.ok === false) {
        const msg = typeof obj.error === 'string' && obj.error.trim() ? obj.error.trim() : `Action failed (${res.status})`;
        return { ok: false, status: res.status, data: parsed as T, error: msg };
      }
      return { ok: true, status: res.status, data: parsed as T, error: null };
    }

    return { ok: true, status: res.status, data: null, error: null };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err instanceof Error ? err.message : 'Network error' };
  }
}
