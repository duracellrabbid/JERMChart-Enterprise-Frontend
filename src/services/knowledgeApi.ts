/**
 * Enterprise Scoped Hybrid Retrieval API client using HttpOnly cookie credentials.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (no complex regex).
 */

import type {
  KbAskRequest,
  KbAskResponse,
  ScopedSearchRequest,
  ScopedSearchResponse,
} from '../types/knowledge';

async function extractErrorMessage(response: Response): Promise<string> {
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

async function knowledgePost<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  return (await response.json()) as T;
}

export async function searchTrustCorpus(
  trustId: string,
  payload: ScopedSearchRequest
): Promise<ScopedSearchResponse> {
  return knowledgePost<ScopedSearchResponse>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/search`,
    payload
  );
}

export async function searchOrgReferenceCorpus(
  payload: ScopedSearchRequest
): Promise<ScopedSearchResponse> {
  return knowledgePost<ScopedSearchResponse>('/api/v1/reference-docs/search', payload);
}

export async function askTrustCorpus(
  trustId: string,
  payload: KbAskRequest
): Promise<KbAskResponse> {
  return knowledgePost<KbAskResponse>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/ask`,
    payload
  );
}

export async function askOrgReferenceCorpus(payload: KbAskRequest): Promise<KbAskResponse> {
  return knowledgePost<KbAskResponse>('/api/v1/reference-docs/ask', payload);
}
