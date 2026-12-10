/**
 * Shared JSON Fetch & API Error Extraction utilities using HttpOnly cookie credentials.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

export async function extractApiErrorMessage(response: Response): Promise<string> {
  const fallback = response.statusText || `Request failed (${response.status})`;
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === 'object') {
      const record = payload as { detail?: unknown; message?: unknown };
      if (typeof record.detail === 'string' && record.detail.length > 0) {
        return record.detail;
      }
      if (typeof record.message === 'string' && record.message.length > 0) {
        return record.message;
      }
    }
  } catch {
    // Non-JSON error body; fall back to statusText
  }
  return fallback;
}

export async function jsonRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (typeof options.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(await extractApiErrorMessage(response));
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}
