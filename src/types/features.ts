export type FeatureKey = 'docstore' | 'rag_ingestion' | 'rag_search' | 'kb_chat';

export type FeatureFlagsMap = Record<FeatureKey, boolean>;

export interface FeatureFlagsResponse {
  flags?: Partial<Record<FeatureKey, boolean>>;
  docstore?: boolean;
  rag_ingestion?: boolean;
  rag_search?: boolean;
  kb_chat?: boolean;
}
