/**
 * TypeScript domain contracts for the Enterprise Document Vault (Trusts & Reference Library).
 */

export type TrustPermission = 'READ_ONLY' | 'READ_WRITE';

export type CorpusType = 'CLIENT_TRUST' | 'ORG_REFERENCE';

export type DocumentStatus = 'ACTIVE' | 'SUPERSEDED' | 'DELETED';

export interface TrustSummary {
  id: string;
  name: string;
  code?: string | null;
  jurisdiction?: string | null;
  status: string;
  permission: TrustPermission;
  created_at: string;
  updated_at?: string;
}

export interface CreateTrustPayload {
  name: string;
  code?: string;
  jurisdiction?: string;
}

export interface DocstoreDocument {
  id: string;
  corpus_type: CorpusType;
  trust_id: string | null;
  title: string;
  filename: string;
  document_family: string;
  effective_date: string | null;
  jurisdiction: string | null;
  version: number;
  supersedes_doc_id: string | null;
  status: DocumentStatus;
  mime_type: string;
  size_bytes: number;
  ingestion_status: string;
  created_at?: string;
  updated_at?: string;
}

export interface DocumentLineageNode {
  doc_id: string;
  doc_title: string;
  document_family: string;
  effective_date: string | null;
  status: string;
  supersedes_doc_id: string | null;
}
