/**
 * Zustand store managing Trust workspaces, Trust Documents, Reference Library, and Lineage.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import { create } from 'zustand';
import * as docstoreApi from '../services/docstoreApi';
import type {
  CreateTrustPayload,
  DocstoreDocument,
  DocumentLineageNode,
  TrustSummary,
} from '../types/docstore';

export interface DocStoreState {
  trusts: TrustSummary[];
  selectedTrustId: string | null;
  trustDocuments: DocstoreDocument[];
  referenceDocuments: DocstoreDocument[];
  lineage: DocumentLineageNode[];
  loading: boolean;
  error: string | null;

  loadTrusts: () => Promise<void>;
  selectTrust: (trustId: string | null) => Promise<void>;
  createTrust: (payload: CreateTrustPayload) => Promise<TrustSummary>;
  uploadTrustDocument: (trustId: string, formData: FormData) => Promise<DocstoreDocument>;
  deleteTrustDocument: (trustId: string, docId: string) => Promise<void>;
  loadReferenceDocuments: () => Promise<void>;
  uploadReferenceDocument: (formData: FormData) => Promise<DocstoreDocument>;
  deleteReferenceDocument: (docId: string) => Promise<void>;
  loadLineage: (trustId: string, docId: string) => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  trusts: [] as TrustSummary[],
  selectedTrustId: null as string | null,
  trustDocuments: [] as DocstoreDocument[],
  referenceDocuments: [] as DocstoreDocument[],
  lineage: [] as DocumentLineageNode[],
  loading: false,
  error: null as string | null,
};

function extractError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

let selectTrustRequestSeq = 0;

export const useDocStore = create<DocStoreState>((set, get) => ({
  ...initialState,

  loadTrusts: async () => {
    set({ loading: true, error: null });
    try {
      const trusts = await docstoreApi.listTrusts();
      const currentSelected = get().selectedTrustId;
      const stillValid = Boolean(currentSelected && trusts.some((t) => t.id === currentSelected));
      const nextSelected = stillValid ? currentSelected : (trusts[0]?.id ?? null);
      set({
        trusts,
        selectedTrustId: nextSelected,
        loading: false,
      });
      if (nextSelected) {
        await get().selectTrust(nextSelected);
      } else {
        set({ trustDocuments: [] });
      }
    } catch (err) {
      set({ loading: false, error: extractError(err, 'Failed to load trusts') });
    }
  },

  selectTrust: async (trustId: string | null) => {
    selectTrustRequestSeq += 1;
    const reqId = selectTrustRequestSeq;
    if (!trustId) {
      set({
        selectedTrustId: null,
        trustDocuments: [],
        lineage: [],
        loading: false,
        error: null,
      });
      return;
    }

    set({
      selectedTrustId: trustId,
      trustDocuments: [],
      lineage: [],
      loading: true,
      error: null,
    });
    try {
      const trustDocuments = await docstoreApi.listTrustDocuments(trustId);
      if (reqId !== selectTrustRequestSeq) {
        return;
      }
      set({ trustDocuments, loading: false });
    } catch (err) {
      if (reqId !== selectTrustRequestSeq) {
        return;
      }
      set({
        trustDocuments: [],
        loading: false,
        error: extractError(err, 'Failed to load trust documents'),
      });
    }
  },

  createTrust: async (payload: CreateTrustPayload) => {
    set({ loading: true, error: null });
    try {
      const created = await docstoreApi.createTrust(payload);
      selectTrustRequestSeq += 1;
      set((state) => ({
        trusts: [created, ...state.trusts],
        selectedTrustId: created.id,
        trustDocuments: [],
        loading: false,
      }));
      return created;
    } catch (err) {
      set({ loading: false, error: extractError(err, 'Failed to create trust') });
      throw err;
    }
  },

  uploadTrustDocument: async (trustId: string, formData: FormData) => {
    set({ loading: true, error: null });
    try {
      const uploaded = await docstoreApi.uploadTrustDocument(trustId, formData);
      const trustDocuments = await docstoreApi.listTrustDocuments(trustId);
      set({ trustDocuments, loading: false });
      return uploaded;
    } catch (err) {
      set({ loading: false, error: extractError(err, 'Failed to upload trust document') });
      throw err;
    }
  },

  deleteTrustDocument: async (trustId: string, docId: string) => {
    set({ loading: true, error: null });
    try {
      await docstoreApi.deleteTrustDocument(trustId, docId);
      set((state) => ({
        trustDocuments: state.trustDocuments.filter((doc) => doc.id !== docId),
        loading: false,
      }));
    } catch (err) {
      set({ loading: false, error: extractError(err, 'Failed to delete trust document') });
      throw err;
    }
  },

  loadReferenceDocuments: async () => {
    set({ loading: true, error: null });
    try {
      const referenceDocuments = await docstoreApi.listReferenceDocuments();
      set({ referenceDocuments, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: extractError(err, 'Failed to load reference documents'),
      });
    }
  },

  uploadReferenceDocument: async (formData: FormData) => {
    set({ loading: true, error: null });
    try {
      const uploaded = await docstoreApi.uploadReferenceDocument(formData);
      const referenceDocuments = await docstoreApi.listReferenceDocuments();
      set({ referenceDocuments, loading: false });
      return uploaded;
    } catch (err) {
      set({
        loading: false,
        error: extractError(err, 'Failed to upload reference document'),
      });
      throw err;
    }
  },

  deleteReferenceDocument: async (docId: string) => {
    set({ loading: true, error: null });
    try {
      await docstoreApi.deleteReferenceDocument(docId);
      set((state) => ({
        referenceDocuments: state.referenceDocuments.filter((doc) => doc.id !== docId),
        loading: false,
      }));
    } catch (err) {
      set({
        loading: false,
        error: extractError(err, 'Failed to delete reference document'),
      });
      throw err;
    }
  },

  loadLineage: async (trustId: string, docId: string) => {
    try {
      const lineage = await docstoreApi.getDocumentLineage(trustId, docId);
      set({ lineage });
    } catch {
      set({ lineage: [] });
    }
  },

  clearError: () => set({ error: null }),

  reset: () => {
    selectTrustRequestSeq += 1;
    set({ ...initialState });
  },
}));
