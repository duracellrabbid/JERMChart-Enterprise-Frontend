/**
 * Server-driven feature flags API client.
 * Consumes GET /api/v1/features with HttpOnly session cookie credentials.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import type { FeatureFlagsMap, FeatureFlagsResponse, FeatureKey } from '../types/features';

export const DEFAULT_FEATURE_FLAGS: FeatureFlagsMap = {
  docstore: false,
  rag_ingestion: false,
  rag_search: false,
  kb_chat: false,
};

const FEATURE_KEYS: readonly FeatureKey[] = [
  'docstore',
  'rag_ingestion',
  'rag_search',
  'kb_chat',
];

function extractRawFlags(payload: unknown): Partial<Record<FeatureKey, unknown>> {
  if (!payload || typeof payload !== 'object') {
    return {};
  }
  const candidate = payload as FeatureFlagsResponse;
  if (candidate.flags && typeof candidate.flags === 'object') {
    return candidate.flags;
  }
  return candidate;
}

/**
 * Coerce an API payload into a complete FeatureFlagsMap, defaulting any missing
 * or non-boolean entries to false (fail-closed).
 */
export function normalizeFeatureFlags(payload: unknown): FeatureFlagsMap {
  const source = extractRawFlags(payload);
  const normalized: FeatureFlagsMap = { ...DEFAULT_FEATURE_FLAGS };
  for (const key of FEATURE_KEYS) {
    normalized[key] = source[key] === true;
  }
  return normalized;
}

/**
 * Fetch the active feature flags for the authenticated AAL2 session.
 */
export async function fetchFeatureFlags(): Promise<FeatureFlagsMap> {
  const response = await fetch('/api/v1/features', {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch feature flags (${response.status})`);
  }

  const data: unknown = await response.json();
  return normalizeFeatureFlags(data);
}
