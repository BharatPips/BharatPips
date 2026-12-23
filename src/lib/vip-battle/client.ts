export interface ApiResponse<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

export async function vipApi<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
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
      const msg =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? String((parsed as { error?: unknown; message?: unknown }).error ?? (parsed as { message?: unknown }).message ?? '')
          : '';
      return { ok: false, status: res.status, data: null, error: msg.trim() || `Request failed (${res.status})` };
    }

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as { ok?: unknown; error?: unknown };
      if (obj.ok === false) {
        return { ok: false, status: res.status, data: parsed as T, error: String(obj.error ?? 'Action failed') };
      }
    }

    return { ok: true, status: res.status, data: (parsed as T) ?? null, error: null };
  } catch (e) {
    return { ok: false, status: 0, data: null, error: e instanceof Error ? e.message : 'Network error' };
  }
}
