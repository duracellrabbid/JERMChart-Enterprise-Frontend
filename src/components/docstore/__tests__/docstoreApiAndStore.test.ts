import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as docstoreApi from '../../../services/docstoreApi';
import { useDocStore } from '../../../store/useDocStore';
import type { DocstoreDocument, DocumentLineageNode, TrustSummary } from '../../../types/docstore';

const sampleTrust: TrustSummary = {
  id: 'trust_1',
  name: 'Alpha Trust',
  code: 'AT-1',
  jurisdiction: 'Jersey',
  status: 'ACTIVE',
  permission: 'READ_WRITE',
  created_at: '2026-01-01T00:00:00Z',
};

const sampleDoc: DocstoreDocument = {
  id: 'doc_1',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_1',
  title: 'Trust Deed',
  filename: 'deed.pdf',
  document_family: 'trust_deed',
  effective_date: '2026-01-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 1024,
  ingestion_status: 'READY',
};

const sampleRefDoc: DocstoreDocument = {
  ...sampleDoc,
  id: 'ref_1',
  corpus_type: 'ORG_REFERENCE',
  trust_id: null,
  title: 'Jersey Trusts Law',
};

const sampleLineage: DocumentLineageNode[] = [
  {
    doc_id: 'doc_1',
    doc_title: 'Trust Deed',
    document_family: 'trust_deed',
    effective_date: '2026-01-01',
    status: 'ACTIVE',
    supersedes_doc_id: null,
  },
];

describe('docstoreApi & useDocStore', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useDocStore.getState().reset();
  });

  it('constructs encoded content URLs', () => {
    expect(docstoreApi.getTrustDocumentContentUrl('trust 1', 'doc/1')).toBe(
      '/api/v1/trusts/trust%201/documents/doc%2F1/content'
    );
    expect(docstoreApi.getReferenceDocumentContentUrl('ref/1')).toBe(
      '/api/v1/reference-docs/ref%2F1/content'
    );
  });

  it('performs trust, trust-document, reference-document, and blob API calls with credentials include', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock as any;

    fetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleTrust] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleTrust })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sampleLineage })
      .mockResolvedValueOnce({ ok: true, status: 204 })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleRefDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ deleted: true }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        blob: async () => new Blob(['pdf'], { type: 'application/pdf' }),
      });

    expect(await docstoreApi.listTrusts()).toEqual([sampleTrust]);
    expect(await docstoreApi.createTrust({ name: 'Alpha Trust' })).toEqual(sampleTrust);
    expect(await docstoreApi.listTrustDocuments('trust_1')).toEqual([sampleDoc]);

    const fd = new FormData();
    expect(await docstoreApi.uploadTrustDocument('trust_1', fd)).toEqual(sampleDoc);
    expect(await docstoreApi.getDocumentLineage('trust_1', 'doc_1')).toEqual(sampleLineage);
    await docstoreApi.deleteTrustDocument('trust_1', 'doc_1');

    expect(await docstoreApi.listReferenceDocuments()).toEqual([sampleRefDoc]);
    expect(await docstoreApi.uploadReferenceDocument(fd)).toEqual(sampleRefDoc);
    await docstoreApi.deleteReferenceDocument('ref_1');

    const blob = await docstoreApi.fetchDocumentContentBlob('/api/v1/trusts/trust_1/documents/doc_1/content');
    expect(blob).toBeInstanceOf(Blob);

    for (const call of fetchMock.mock.calls) {
      expect(call[1].credentials).toBe('include');
    }
  });

  it('extracts API error detail, message, or status fallback when requests fail', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock as any;

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({ detail: 'TRUST_ACCESS_DENIED' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ message: 'INVALID_UPLOAD' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: '',
        json: async () => {
          throw new Error('invalid json');
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({}),
      });

    await expect(docstoreApi.listTrusts()).rejects.toThrow('TRUST_ACCESS_DENIED');
    await expect(docstoreApi.listTrusts()).rejects.toThrow('INVALID_UPLOAD');
    await expect(docstoreApi.listTrusts()).rejects.toThrow('Request failed (500)');
    await expect(docstoreApi.fetchDocumentContentBlob('/bad')).rejects.toThrow('Not Found');
  });

  it('manages useDocStore state for trusts, documents, reference docs, lineage, and errors', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock as any;

    // loadTrusts -> selectTrust -> createTrust -> uploadTrustDocument -> deleteTrustDocument
    fetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleTrust] })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ ...sampleTrust, id: 'trust_2' }) })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      .mockResolvedValueOnce({ ok: true, status: 204 })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sampleLineage })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleRefDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      .mockResolvedValueOnce({ ok: true, status: 204 });

    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().trusts).toEqual([sampleTrust]);

    await useDocStore.getState().selectTrust('trust_1');
    expect(useDocStore.getState().selectedTrustId).toBe('trust_1');
    expect(useDocStore.getState().trustDocuments).toEqual([sampleDoc]);

    // loadTrusts preserves valid selectedTrustId
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleTrust] });
    // Actually keep deterministic order: reset mock queue cleanly
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleTrust] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ ...sampleTrust, id: 'trust_2' }) })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      .mockResolvedValueOnce({ ok: true, status: 204 })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sampleLineage })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleRefDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      .mockResolvedValueOnce({ ok: true, status: 204 });

    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().selectedTrustId).toBe('trust_1');

    await useDocStore.getState().createTrust({ name: 'Beta Trust' });
    expect(useDocStore.getState().selectedTrustId).toBe('trust_2');

    const fd = new FormData();
    await useDocStore.getState().uploadTrustDocument('trust_2', fd);
    expect(useDocStore.getState().trustDocuments).toEqual([sampleDoc]);

    await useDocStore.getState().deleteTrustDocument('trust_2', 'doc_1');
    expect(useDocStore.getState().trustDocuments).toEqual([]);

    await useDocStore.getState().loadLineage('trust_2', 'doc_1');
    expect(useDocStore.getState().lineage).toEqual(sampleLineage);

    await useDocStore.getState().loadReferenceDocuments();
    expect(useDocStore.getState().referenceDocuments).toEqual([sampleRefDoc]);

    await useDocStore.getState().uploadReferenceDocument(fd);
    expect(useDocStore.getState().referenceDocuments).toEqual([sampleRefDoc]);

    await useDocStore.getState().deleteReferenceDocument('ref_1');
    expect(useDocStore.getState().referenceDocuments).toEqual([]);

    await useDocStore.getState().selectTrust(null);
    expect(useDocStore.getState().selectedTrustId).toBeNull();
    expect(useDocStore.getState().trustDocuments).toEqual([]);
  });

  it('captures errors across useDocStore actions and supports clearError', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('Network down'));
    global.fetch = fetchMock as any;

    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().error).toBe('Network down');
    useDocStore.getState().clearError();
    expect(useDocStore.getState().error).toBeNull();

    await useDocStore.getState().selectTrust('trust_1');
    expect(useDocStore.getState().error).toBe('Network down');

    await expect(useDocStore.getState().createTrust({ name: 'Fail' })).rejects.toThrow('Network down');
    await expect(useDocStore.getState().uploadTrustDocument('t1', new FormData())).rejects.toThrow('Network down');
    await expect(useDocStore.getState().deleteTrustDocument('t1', 'd1')).rejects.toThrow('Network down');

    await useDocStore.getState().loadReferenceDocuments();
    expect(useDocStore.getState().error).toBe('Network down');

    await expect(useDocStore.getState().uploadReferenceDocument(new FormData())).rejects.toThrow('Network down');
    await expect(useDocStore.getState().deleteReferenceDocument('r1')).rejects.toThrow('Network down');

    // loadLineage silently clears lineage on error
    await useDocStore.getState().loadLineage('t1', 'd1');
    expect(useDocStore.getState().lineage).toEqual([]);

    // Non-Error rejection falls back to default message
    fetchMock.mockRejectedValueOnce('unknown');
    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().error).toBe('Failed to load trusts');
  });
});
