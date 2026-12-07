/**
 * Enterprise Document Vault API client with HttpOnly cookie credentials.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (no complex regex).
 */

import type {
  CreateTrustPayload,
  DocstoreDocument,
  DocumentLineageNode,
  TrustSummary,
} from '../types/docstore';

async function extractApiErrorMessage(response: Response): Promise<string> {
  const fallback = response.statusText || `Request failed (${response.status})`;
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === 'object') {
      const candidate = payload as { detail?: unknown; message?: unknown };
      if (typeof candidate.detail === 'string' && candidate.detail.length > 0) {
        return candidate.detail;
      }
      if (typeof candidate.message === 'string' && candidate.message.length > 0) {
        return candidate.message;
      }
    }
  } catch {
    // Non-JSON error body; fall back to statusText
  }
  return fallback;
}

async function docstoreJsonFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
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

export function getTrustDocumentContentUrl(trustId: string, docId: string): string {
  return `/api/v1/trusts/${encodeURIComponent(trustId)}/documents/${encodeURIComponent(docId)}/content`;
}

export function getReferenceDocumentContentUrl(docId: string): string {
  return `/api/v1/reference-docs/${encodeURIComponent(docId)}/content`;
}

export async function listTrusts(): Promise<TrustSummary[]> {
  return docstoreJsonFetch<TrustSummary[]>('/api/v1/trusts');
}

export async function createTrust(payload: CreateTrustPayload): Promise<TrustSummary> {
  return docstoreJsonFetch<TrustSummary>('/api/v1/trusts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listTrustDocuments(trustId: string): Promise<DocstoreDocument[]> {
  return docstoreJsonFetch<DocstoreDocument[]>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/documents`
  );
}

export async function uploadTrustDocument(
  trustId: string,
  formData: FormData
): Promise<DocstoreDocument> {
  return docstoreJsonFetch<DocstoreDocument>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/documents`,
    {
      method: 'POST',
      body: formData,
    }
  );
}

export async function deleteTrustDocument(trustId: string, docId: string): Promise<void> {
  await docstoreJsonFetch<unknown>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/documents/${encodeURIComponent(docId)}`,
    { method: 'DELETE' }
  );
}

export async function getDocumentLineage(
  trustId: string,
  docId: string
): Promise<DocumentLineageNode[]> {
  return docstoreJsonFetch<DocumentLineageNode[]>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/documents/${encodeURIComponent(docId)}/lineage`
  );
}

export async function fetchDocumentContentBlob(
  url: string,
  signal?: AbortSignal
): Promise<Blob> {
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    signal,
  });

  if (!response.ok) {
    throw new Error(await extractApiErrorMessage(response));
  }

  return response.blob();
}

export async function listReferenceDocuments(): Promise<DocstoreDocument[]> {
  return docstoreJsonFetch<DocstoreDocument[]>('/api/v1/reference-docs');
}

export async function uploadReferenceDocument(formData: FormData): Promise<DocstoreDocument> {
  return docstoreJsonFetch<DocstoreDocument>('/api/v1/reference-docs', {
    method: 'POST',
    body: formData,
  });
}

export async function deleteReferenceDocument(docId: string): Promise<void> {
  await docstoreJsonFetch<unknown>(`/api/v1/reference-docs/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
  });
}
