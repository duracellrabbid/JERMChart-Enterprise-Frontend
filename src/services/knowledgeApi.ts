/**
 * Enterprise Scoped Hybrid Retrieval API client using HttpOnly cookie credentials.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (no complex regex).
 */

import { jsonRequest } from './apiClient';
import type {
  KbAskRequest,
  KbAskResponse,
  ScopedSearchRequest,
  ScopedSearchResponse,
} from '../types/knowledge';

async function knowledgePost<T>(url: string, body: unknown): Promise<T> {
  return jsonRequest<T>(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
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
