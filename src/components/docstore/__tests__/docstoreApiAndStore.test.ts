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

  it('extracts API error detail, message, non-object JSON, or status fallback when requests fail', async () => {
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
        status: 422,
        statusText: 'Unprocessable Entity',
        json: async () => 'plain string error',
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
    await expect(docstoreApi.listTrusts()).rejects.toThrow('Unprocessable Entity');
    await expect(docstoreApi.listTrusts()).rejects.toThrow('Request failed (500)');
    await expect(docstoreApi.fetchDocumentContentBlob('/bad')).rejects.toThrow('Not Found');
  });

  it('manages useDocStore state including auto-selecting initial trust and loading its documents', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock as any;

    fetchMock
      // 1. loadTrusts -> returns [sampleTrust], auto-selects trust_1 and loads [sampleDoc]
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleTrust] })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      // 2. loadTrusts again with valid selectedTrustId -> preserves trust_1 and reloads [sampleDoc]
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleTrust] })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      // 3. loadTrusts returning [] -> clears selectedTrustId and trustDocuments
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] })
      // 4. createTrust -> trust_2
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ ...sampleTrust, id: 'trust_2' }) })
      // 5. uploadTrustDocument -> returns sampleDoc, then reloads trustDocuments
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleDoc] })
      // 6. deleteTrustDocument
      .mockResolvedValueOnce({ ok: true, status: 204 })
      // 7. loadLineage
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sampleLineage })
      // 8. loadReferenceDocuments
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      // 9. uploadReferenceDocument -> returns sampleRefDoc, then reloads referenceDocuments
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => sampleRefDoc })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [sampleRefDoc] })
      // 10. deleteReferenceDocument
      .mockResolvedValueOnce({ ok: true, status: 204 });

    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().trusts).toEqual([sampleTrust]);
    expect(useDocStore.getState().selectedTrustId).toBe('trust_1');
    expect(useDocStore.getState().trustDocuments).toEqual([sampleDoc]);

    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().selectedTrustId).toBe('trust_1');

    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().selectedTrustId).toBeNull();
    expect(useDocStore.getState().trustDocuments).toEqual([]);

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

    await useDocStore.getState().loadLineage('t1', 'd1');
    expect(useDocStore.getState().lineage).toEqual([]);

    fetchMock.mockRejectedValueOnce('unknown');
    await useDocStore.getState().loadTrusts();
    expect(useDocStore.getState().error).toBe('Failed to load trusts');

    // Non-Error rejections for remaining actions to ensure full branch coverage
    fetchMock.mockRejectedValue('non-error');
    await useDocStore.getState().selectTrust('trust_1');
    expect(useDocStore.getState().error).toBe('Failed to load trust documents');
    await expect(useDocStore.getState().createTrust({ name: 'Fail' })).rejects.toBe('non-error');
    await expect(useDocStore.getState().uploadTrustDocument('t1', new FormData())).rejects.toBe('non-error');
    await expect(useDocStore.getState().deleteTrustDocument('t1', 'd1')).rejects.toBe('non-error');
    await useDocStore.getState().loadReferenceDocuments();
    expect(useDocStore.getState().error).toBe('Failed to load reference documents');
    await expect(useDocStore.getState().uploadReferenceDocument(new FormData())).rejects.toBe('non-error');
    await expect(useDocStore.getState().deleteReferenceDocument('r1')).rejects.toBe('non-error');
  });

  it('guards against out-of-order selectTrust responses and late rejections', async () => {
    let resolveSlow: (val: any) => void = () => {};
    let rejectSlowErr: (err: any) => void = () => {};

    const docTrust2: DocstoreDocument = { ...sampleDoc, id: 'doc_2', trust_id: 'trust_2', title: 'Beta Deed' };
    const fetchMock = vi.fn();
    global.fetch = fetchMock as any;

    // 1. Slow selectTrust('trust_1') resolves AFTER fast selectTrust('trust_2')
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSlow = resolve;
          })
      )
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [docTrust2],
      });

    const p1 = useDocStore.getState().selectTrust('trust_1');
    const p2 = useDocStore.getState().selectTrust('trust_2');
    await p2;

    expect(useDocStore.getState().selectedTrustId).toBe('trust_2');
    expect(useDocStore.getState().trustDocuments).toEqual([docTrust2]);

    resolveSlow({
      ok: true,
      status: 200,
      json: async () => [sampleDoc],
    });
    await p1;

    expect(useDocStore.getState().selectedTrustId).toBe('trust_2');
    expect(useDocStore.getState().trustDocuments).toEqual([docTrust2]);

    // 2. Slow selectTrust('trust_1') rejects AFTER selectTrust('trust_2') succeeds
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectSlowErr = reject;
          })
      )
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [docTrust2],
      });

    const p3 = useDocStore.getState().selectTrust('trust_1');
    const p4 = useDocStore.getState().selectTrust('trust_2');
    await p4;

    rejectSlowErr(new Error('Stale trust_1 error'));
    await p3;

    expect(useDocStore.getState().selectedTrustId).toBe('trust_2');
    expect(useDocStore.getState().trustDocuments).toEqual([docTrust2]);
    expect(useDocStore.getState().error).toBeNull();
  });

  it('clears trustDocuments immediately and sets loading true while selectTrust fetch is pending', async () => {
    let resolveFetch: (val: any) => void = () => {};
    const docTrust2: DocstoreDocument = {
      ...sampleDoc,
      id: 'doc_2',
      trust_id: 'trust_2',
      title: 'Beta Deed',
    };
    const fetchMock = vi.fn().mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );
    global.fetch = fetchMock as any;

    useDocStore.setState({
      selectedTrustId: 'trust_1',
      trustDocuments: [sampleDoc],
      loading: false,
      error: 'stale error',
    });

    const pendingSelect = useDocStore.getState().selectTrust('trust_2');

    // Synchronously before fetch resolves: trustDocuments must already be cleared and loading true
    const midFlight = useDocStore.getState();
    expect(midFlight.selectedTrustId).toBe('trust_2');
    expect(midFlight.trustDocuments).toEqual([]);
    expect(midFlight.loading).toBe(true);
    expect(midFlight.error).toBeNull();

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => [docTrust2],
    });
    await pendingSelect;

    const settled = useDocStore.getState();
    expect(settled.loading).toBe(false);
    expect(settled.trustDocuments).toEqual([docTrust2]);
  });
});
