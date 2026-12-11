import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as pdfjsLib from 'pdfjs-dist';
import { SandboxedDocumentViewer, findGoverningDocument } from '../SandboxedDocumentViewer';
import type { DocstoreDocument, DocumentLineageNode } from '../../../types/docstore';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(),
}));

const supersededDoc: DocstoreDocument = {
  id: 'doc_v1',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_1',
  title: 'Original Trust Deed (2018)',
  filename: 'deed_2018.pdf',
  document_family: 'trust_deed',
  effective_date: '2018-03-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'SUPERSEDED',
  mime_type: 'application/pdf',
  size_bytes: 1024,
  ingestion_status: 'READY',
};

const intermediateDoc: DocstoreDocument = {
  id: 'doc_v2',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_1',
  title: 'First Deed of Variation (2022)',
  filename: 'deed_2022.pdf',
  document_family: 'deed_of_variation',
  effective_date: '2022-04-01',
  jurisdiction: 'Jersey',
  version: 2,
  supersedes_doc_id: 'doc_v1',
  status: 'SUPERSEDED',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  ingestion_status: 'READY',
};

const governingDoc: DocstoreDocument = {
  id: 'doc_v3',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_1',
  title: 'Restated Trust Deed (2026)',
  filename: 'deed_2026.pdf',
  document_family: 'trust_deed',
  effective_date: '2026-01-01',
  jurisdiction: 'Jersey',
  version: 3,
  supersedes_doc_id: 'doc_v2',
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 4096,
  ingestion_status: 'READY',
};

const pngDoc: DocstoreDocument = {
  id: 'doc_img',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_1',
  title: 'Signed Execution Page',
  filename: 'signature.png',
  document_family: 'correspondence',
  effective_date: '2026-02-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'image/png',
  size_bytes: 512,
  ingestion_status: 'READY',
};

function createPdfMock(numPages = 2) {
  const renderSpy = vi.fn().mockReturnValue({ promise: Promise.resolve() });
  const getViewportSpy = vi.fn().mockImplementation(({ scale }: { scale: number }) => ({
    width: 600 * scale,
    height: 800 * scale,
  }));
  const getPageSpy = vi.fn().mockResolvedValue({
    getViewport: getViewportSpy,
    render: renderSpy,
  });
  const destroySpy = vi.fn().mockResolvedValue(undefined);
  const getDocumentSpy = vi.mocked(pdfjsLib.getDocument).mockReturnValue({
    promise: Promise.resolve({
      numPages,
      getPage: getPageSpy,
      destroy: destroySpy,
    }),
  } as any);

  return { getDocumentSpy, getPageSpy, getViewportSpy, renderSpy, destroySpy };
}

describe('SandboxedDocumentViewer (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as any);
  });

  it('displays amber supersession banner with one-click Jump to Governing Document button when SUPERSEDED', async () => {
    createPdfMock(1);
    const onSelectDocument = vi.fn();
    const loadContent = vi.fn().mockResolvedValue(new ArrayBuffer(16));
    const lineage: DocumentLineageNode[] = [
      {
        doc_id: 'doc_v3',
        doc_title: 'Restated Trust Deed (2026)',
        document_family: 'trust_deed',
        effective_date: '2026-01-01',
        status: 'ACTIVE',
        supersedes_doc_id: 'doc_v2',
      },
    ];

    render(
      <SandboxedDocumentViewer
        document={supersededDoc}
        documents={[supersededDoc, intermediateDoc, governingDoc]}
        lineage={lineage}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v1/content"
        onClose={vi.fn()}
        onSelectDocument={onSelectDocument}
        loadContent={loadContent}
      />
    );

    const banner = await screen.findByTestId('supersession-banner');
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveAttribute('role', 'status');
    expect(banner).toHaveTextContent(/superseded/i);

    const jumpBtn = screen.getByRole('button', { name: /jump to governing document/i });
    fireEvent.click(jumpBtn);

    expect(onSelectDocument).toHaveBeenCalledWith(governingDoc);
  });

  it('does not render supersession banner for ACTIVE document', async () => {
    createPdfMock(1);
    const loadContent = vi.fn().mockResolvedValue(new ArrayBuffer(16));

    render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[supersededDoc, governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('pdf-canvas')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('supersession-banner')).not.toBeInTheDocument();
  });

  it('renders PDF onto canvas via pdfjs-dist without iframe and supports pagination and zoom', async () => {
    const { getDocumentSpy, getPageSpy, renderSpy } = createPdfMock(3);
    const loadContent = vi.fn().mockResolvedValue(new ArrayBuffer(32));

    const { container } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
      />
    );

    await waitFor(() => {
      expect(getDocumentSpy).toHaveBeenCalledTimes(1);
      expect(getPageSpy).toHaveBeenCalledWith(1);
      expect(renderSpy).toHaveBeenCalled();
    });

    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/page 1 of 3/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    await waitFor(() => {
      expect(getPageSpy).toHaveBeenCalledWith(2);
      expect(screen.getByText(/page 2 of 3/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /zoom in/i }));
    await waitFor(() => {
      expect(screen.getByText('125%')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /previous page/i }));
    await waitFor(() => {
      expect(getPageSpy).toHaveBeenCalledWith(1);
    });
  });

  it('renders image via object URL and revokes object URL cleanly on unmount', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-signature');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    const loadContent = vi.fn().mockResolvedValue(blob);

    const { unmount } = render(
      <SandboxedDocumentViewer
        document={pngDoc}
        documents={[pngDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_img/content"
        onClose={vi.fn()}
        loadContent={loadContent}
      />
    );

    const img = await screen.findByRole('img', { name: /signed execution page/i });
    expect(img).toHaveAttribute('src', 'blob:mock-signature');
    expect(createUrlSpy).toHaveBeenCalledWith(blob);

    unmount();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-signature');
  });

  it('handles content load errors, unsupported MIME types, zoom out, and lineage fallback lookup', async () => {
    const loadErrorFn = vi.fn().mockRejectedValue(new Error('DECRYPT_FAILED'));

    const { rerender } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadErrorFn}
      />
    );

    expect(await screen.findByText('DECRYPT_FAILED')).toBeInTheDocument();

    const docxDoc: DocstoreDocument = {
      ...governingDoc,
      id: 'doc_docx',
      mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      status: 'SUPERSEDED',
    };
    const onSelectDocument = vi.fn();

    rerender(
      <SandboxedDocumentViewer
        document={docxDoc}
        documents={[docxDoc, governingDoc]}
        lineage={[
          {
            doc_id: 'doc_v3',
            doc_title: 'Restated Trust Deed (2026)',
            document_family: 'trust_deed',
            effective_date: '2026-01-01',
            status: 'ACTIVE',
            supersedes_doc_id: 'doc_docx',
          },
        ]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_docx/content"
        onClose={vi.fn()}
        onSelectDocument={onSelectDocument}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );

    expect(await screen.findByText(/preview is not supported/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /jump to governing document/i }));
    expect(onSelectDocument).toHaveBeenCalledWith(governingDoc);
  });

  it('renders nothing when document prop is null and handles zoom out on PDF', async () => {
    const { container, rerender } = render(
      <SandboxedDocumentViewer
        document={null}
        contentUrl={null}
        onClose={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();

    createPdfMock(1);
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    (pdfBlob as any).arrayBuffer = vi.fn().mockResolvedValue(new ArrayBuffer(8));

    rerender(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(pdfBlob)}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('100%')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /zoom out/i }));
    await waitFor(() => {
      expect(screen.getByText('75%')).toBeInTheDocument();
    });
  });

  it('covers findGoverningDocument edge cases, PDF parse/render errors, and ArrayBuffer images', async () => {
    expect(findGoverningDocument(governingDoc, [governingDoc], [])).toBeNull();
    expect(findGoverningDocument(supersededDoc, [supersededDoc], [])).toBeNull();
    expect(
      findGoverningDocument(supersededDoc, [supersededDoc], [
        {
          doc_id: 'missing_doc',
          doc_title: 'Missing',
          document_family: 'trust_deed',
          effective_date: '2026-01-01',
          status: 'ACTIVE',
          supersedes_doc_id: 'doc_v1',
        },
      ])
    ).toBeNull();

    // Non-Error rejection from loadContent
    const { rerender } = render(
      <SandboxedDocumentViewer
        document={supersededDoc}
        documents={[supersededDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v1/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockRejectedValue('boom')}
      />
    );
    expect(await screen.findByText('Failed to load document content')).toBeInTheDocument();
    // Banner renders without jump button when no governing doc exists
    expect(screen.getByTestId('supersession-banner')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /jump to governing document/i })).not.toBeInTheDocument();

    // Pre-configured workerSrc + PDF parse error
    (pdfjsLib.GlobalWorkerOptions as any).workerSrc = '/custom-worker.js';
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.reject(new Error('CORRUPT_PDF')),
          destroy: vi.fn(),
        }) as any
    );

    rerender(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    expect(await screen.findByText('CORRUPT_PDF')).toBeInTheDocument();

    // PDF render error
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.resolve({
            numPages: 1,
            getPage: vi.fn().mockRejectedValue(new Error('RENDER_FAIL')),
          }),
          destroy: vi.fn(),
        }) as any
    );

    rerender(
      <SandboxedDocumentViewer
        document={{ ...governingDoc, id: 'doc_render_err' }}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_render_err/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    expect(await screen.findByText('RENDER_FAIL')).toBeInTheDocument();

    // Image from ArrayBuffer
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:arraybuffer-img');
    rerender(
      <SandboxedDocumentViewer
        document={pngDoc}
        documents={[pngDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_img/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    const img = await screen.findByRole('img', { name: /signed execution page/i });
    expect(img).toHaveAttribute('src', 'blob:arraybuffer-img');
    expect(createUrlSpy).toHaveBeenCalled();

    // Successful render when canvas.getContext('2d') returns null
    const renderWithNullCtx = vi.fn().mockReturnValue({ promise: Promise.resolve() });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.resolve({
            numPages: 1,
            getPage: vi.fn().mockResolvedValue({
              getViewport: () => ({ width: 100, height: 100 }),
              render: renderWithNullCtx,
            }),
          }),
          destroy: vi.fn(),
        }) as any
    );
    rerender(
      <SandboxedDocumentViewer
        document={{ ...governingDoc, id: 'doc_null_ctx' }}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_null_ctx/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    await waitFor(() => expect(renderWithNullCtx).toHaveBeenCalled());

    // Non-Error PDF parse & render rejections
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () => ({ promise: Promise.reject('non-error-parse'), destroy: vi.fn() }) as any
    );
    rerender(
      <SandboxedDocumentViewer
        document={{ ...governingDoc, id: 'doc_parse_str' }}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_parse_str/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    expect(await screen.findByText('Failed to parse PDF document')).toBeInTheDocument();

    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.resolve({
            numPages: 1,
            getPage: vi.fn().mockRejectedValue('non-error-render'),
          }),
          destroy: vi.fn(),
        }) as any
    );
    rerender(
      <SandboxedDocumentViewer
        document={{ ...governingDoc, id: 'doc_render_str' }}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_render_str/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    expect(await screen.findByText('Failed to render PDF page')).toBeInTheDocument();
  });

  it('aborts in-flight content, PDF load, and page render cleanly on unmount', async () => {
    let resolveLoad!: (value: ArrayBuffer) => void;
    const pendingLoad = new Promise<ArrayBuffer>((res) => {
      resolveLoad = res;
    });
    const { unmount: unmountLoad } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={() => pendingLoad}
      />
    );
    unmountLoad();
    resolveLoad(new ArrayBuffer(8));

    let rejectLoad!: (err: Error) => void;
    const failingLoad = new Promise<ArrayBuffer>((_res, rej) => {
      rejectLoad = rej;
    });
    const { unmount: unmountLoadErr } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={() => failingLoad}
      />
    );
    unmountLoadErr();
    rejectLoad(new Error('late error'));

    // Unmount during pending getDocument & pending getPage
    let resolvePdf!: (doc: any) => void;
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: new Promise((res) => {
            resolvePdf = res;
          }),
          destroy: vi.fn(),
        }) as any
    );
    const { unmount: unmountPdf } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    await waitFor(() => expect(pdfjsLib.getDocument).toHaveBeenCalled());
    unmountPdf();
    resolvePdf({ numPages: 1, getPage: vi.fn() });

    let resolvePage!: (page: any) => void;
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.resolve({
            numPages: 1,
            getPage: () =>
              new Promise((res) => {
                resolvePage = res;
              }),
          }),
          destroy: vi.fn(),
        }) as any
    );
    const { unmount: unmountPage } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    await waitFor(() => expect(resolvePage).toBeDefined());
    unmountPage();
    resolvePage({ getViewport: () => ({ width: 10, height: 10 }), render: () => ({ promise: Promise.resolve() }) });

    // Unmount during pending PDF arrayBuffer conversion and rejected getDocument/getPage after unmount
    const slowBlob = new Blob(['pdf'], { type: 'application/pdf' });
    let resolveArr!: (buf: ArrayBuffer) => void;
    (slowBlob as any).arrayBuffer = () =>
      new Promise<ArrayBuffer>((res) => {
        resolveArr = res;
      });
    const { unmount: unmountBlob } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(slowBlob)}
      />
    );
    await waitFor(() => expect(resolveArr).toBeDefined());
    unmountBlob();
    resolveArr(new ArrayBuffer(8));

    let rejectPdf!: (e: Error) => void;
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: new Promise((_res, rej) => {
            rejectPdf = rej;
          }),
          destroy: vi.fn(),
        }) as any
    );
    const { unmount: unmountPdfErr } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    await waitFor(() => expect(rejectPdf).toBeDefined());
    unmountPdfErr();
    rejectPdf(new Error('late pdf err'));

    let rejectPage!: (e: Error) => void;
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.resolve({
            numPages: 1,
            getPage: () =>
              new Promise((_res, rej) => {
                rejectPage = rej;
              }),
          }),
          destroy: vi.fn(),
        }) as any
    );
    const { unmount: unmountPageErr } = render(
      <SandboxedDocumentViewer
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={vi.fn().mockResolvedValue(new ArrayBuffer(8))}
      />
    );
    await waitFor(() => expect(rejectPage).toBeDefined());
    unmountPageErr();
    rejectPage(new Error('late page err'));
  });

  it('supports inline mode, highlightCitation page jump, provenance bar, and Legal Highlighter Gold bbox overlay', async () => {
    const { getPageSpy } = createPdfMock(5);
    const loadContent = vi.fn().mockResolvedValue(new ArrayBuffer(32));

    const { container, rerender } = render(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 3,
          bbox: { l: 0.1, t: 0.2, r: 0.85, b: 0.35 },
          clauseRef: 'Clause 7.2',
          corpusType: 'CLIENT_TRUST',
        }}
      />
    );

    // Inline mode renders directly without modal dialog backdrop
    expect(screen.getByTestId('sandboxed-viewer-inline')).toBeInTheDocument();
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    await waitFor(() => {
      expect(getPageSpy).toHaveBeenCalledWith(3);
      expect(screen.getByText(/page 3 of 5/i)).toBeInTheDocument();
    });

    // Slim provenance bar shows Trust Vault + ACTIVE + Clause / Page
    const provenanceBar = screen.getByTestId('viewer-provenance-bar');
    expect(provenanceBar).toHaveTextContent('Trust Vault');
    expect(provenanceBar).toHaveTextContent('ACTIVE');
    expect(provenanceBar).toHaveTextContent('Clause 7.2 · Page 3');

    // Legal Highlighter Gold bounding-box overlay on matching page
    const highlight = screen.getByTestId('pdf-citation-highlight');
    expect(highlight).toHaveStyle({
      left: '10%',
      top: '20%',
      width: '75%',
      height: '15%',
      backgroundColor: 'rgba(217, 119, 6, 0.18)',
      border: '1.5px solid #d97706',
    });

    // Navigating away from page 3 hides the highlight overlay
    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    await waitFor(() => {
      expect(screen.getByText(/page 4 of 5/i)).toBeInTheDocument();
    });
    expect(screen.queryByTestId('pdf-citation-highlight')).not.toBeInTheDocument();

    // Updating highlightCitation jumps to new page and supports tuple bbox + ORG_REFERENCE + SUPERSEDED
    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={supersededDoc}
        documents={[supersededDoc]}
        contentUrl="/api/v1/reference-docs/doc_v1/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 2,
          bbox: [0.05, 0.15, 0.55, 0.45],
          clauseRef: null,
          corpusType: 'ORG_REFERENCE',
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/page 2 of 5/i)).toBeInTheDocument();
    });
    const updatedBar = screen.getByTestId('viewer-provenance-bar');
    expect(updatedBar).toHaveTextContent('Org Reference');
    expect(updatedBar).toHaveTextContent('SUPERSEDED');
    expect(updatedBar).toHaveTextContent('Page 2');

    const tupleHighlight = screen.getByTestId('pdf-citation-highlight');
    expect(tupleHighlight).toHaveStyle({ left: '5%', top: '15%', width: '50%', height: '30%' });
  });

  it('handles alternate bbox formats (x0/y0/x1/y1, x/y/width/height, left/top/width/height, invalid)', async () => {
    createPdfMock(2);
    const loadContent = vi.fn().mockResolvedValue(new ArrayBuffer(16));

    const { rerender } = render(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 1,
          bbox: { x0: 0.2, y0: 0.1, x1: 0.6, y1: 0.3 },
        }}
      />
    );

    await waitFor(() => expect(screen.getByTestId('pdf-citation-highlight')).toBeInTheDocument());
    expect(screen.getByTestId('pdf-citation-highlight')).toHaveStyle({
      left: '20%',
      top: '10%',
      width: '40%',
      height: '20%',
    });

    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 1,
          bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
        }}
      />
    );
    expect(screen.getByTestId('pdf-citation-highlight')).toHaveStyle({
      left: '10%',
      top: '20%',
      width: '30%',
      height: '40%',
    });

    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 1,
          bbox: { left: 0.25, top: 0.25, width: 0.5, height: 0.25 },
        }}
      />
    );
    expect(screen.getByTestId('pdf-citation-highlight')).toHaveStyle({
      left: '25%',
      top: '25%',
      width: '50%',
      height: '25%',
    });

    // Invalid/zero-area or unknown bbox formats render no highlight overlay
    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 1,
          bbox: { foo: 1, bar: 2 },
        }}
      />
    );
    expect(screen.queryByTestId('pdf-citation-highlight')).not.toBeInTheDocument();

    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 1,
          bbox: [Number.NaN, 0, 0.5, 0.5],
        }}
      />
    );
    expect(screen.queryByTestId('pdf-citation-highlight')).not.toBeInTheDocument();

    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 1,
          bbox: [0.5, 0.5, 0.5, 0.8],
        }}
      />
    );
    expect(screen.queryByTestId('pdf-citation-highlight')).not.toBeInTheDocument();

    // Null bbox and zero-page PDF fallback
    const { getDocumentSpy } = createPdfMock(0);
    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={{ ...governingDoc, id: 'doc_zero_pages' }}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_zero_pages/content"
        onClose={vi.fn()}
        loadContent={loadContent}
        highlightCitation={{
          page: 2,
          bbox: null,
        }}
      />
    );
    await waitFor(() => {
      expect(getDocumentSpy).toHaveBeenCalled();
      expect(screen.getByText(/Page 2 of 1/i)).toBeInTheDocument();
    });
    expect(screen.queryByTestId('pdf-citation-highlight')).not.toBeInTheDocument();
  });

  it('supports direct page jump via Jump to page input, ArrowLeft/ArrowRight keyboard paging, formatted document family, and contentUrl=null error state', async () => {
    const { getPageSpy } = createPdfMock(5);
    const loadContent = vi.fn().mockResolvedValue(new ArrayBuffer(32));

    const { rerender } = render(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl="/api/v1/trusts/trust_1/documents/doc_v3/content"
        onClose={vi.fn()}
        loadContent={loadContent}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();
    });
    expect(screen.getByText('deed_2026.pdf · v3 · Trust Deed')).toBeInTheDocument();

    const pageInput = screen.getByLabelText(/Jump to page/i) as HTMLInputElement;
    expect(pageInput.value).toBe('1');

    // Jump via Enter
    fireEvent.change(pageInput, { target: { value: '4' } });
    fireEvent.keyDown(pageInput, { key: 'Enter' });
    await waitFor(() => {
      expect(getPageSpy).toHaveBeenCalledWith(4);
      expect(screen.getByText(/Page 4 of 5/i)).toBeInTheDocument();
    });

    // Clamping on blur (> numPages -> 5, < 1 -> 1, NaN -> resets to current page)
    fireEvent.change(pageInput, { target: { value: '99' } });
    fireEvent.blur(pageInput);
    await waitFor(() => {
      expect(screen.getByText(/Page 5 of 5/i)).toBeInTheDocument();
    });
    expect(pageInput.value).toBe('5');

    fireEvent.change(pageInput, { target: { value: '0' } });
    fireEvent.blur(pageInput);
    await waitFor(() => {
      expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();
    });

    fireEvent.change(pageInput, { target: { value: '' } });
    fireEvent.blur(pageInput);
    expect(pageInput.value).toBe('1');

    // Submitting current page does not trigger redundant page change
    fireEvent.change(pageInput, { target: { value: '1' } });
    fireEvent.keyDown(pageInput, { key: 'Enter' });
    expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();

    // Non-Enter key inside pageInput is ignored
    fireEvent.keyDown(pageInput, { key: 'Escape' });

    // ArrowRight / ArrowLeft on window changes page, but is skipped inside input/textarea/select/contentEditable
    fireEvent.keyDown(pageInput, { key: 'ArrowRight' });
    expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();

    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    fireEvent.keyDown(textarea, { key: 'ArrowRight' });
    expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();
    document.body.removeChild(textarea);

    const selectEl = document.createElement('select');
    document.body.appendChild(selectEl);
    fireEvent.keyDown(selectEl, { key: 'ArrowRight' });
    expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();
    document.body.removeChild(selectEl);

    const editableDiv = document.createElement('div');
    Object.defineProperty(editableDiv, 'isContentEditable', { value: true });
    document.body.appendChild(editableDiv);
    fireEvent.keyDown(editableDiv, { key: 'ArrowRight' });
    expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();
    document.body.removeChild(editableDiv);

    // Non-arrow key on window is ignored; non-HTMLElement target (document) bubbles and advances
    fireEvent.keyDown(window, { key: 'a' });
    expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    await waitFor(() => {
      expect(screen.getByText(/Page 2 of 5/i)).toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    await waitFor(() => {
      expect(screen.getByText(/Page 1 of 5/i)).toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await waitFor(() => {
      expect(screen.getByText(/Page 2 of 5/i)).toBeInTheDocument();
    });

    // contentUrl === null renders clear error state instead of blank placeholder
    rerender(
      <SandboxedDocumentViewer
        inline={true}
        document={governingDoc}
        documents={[governingDoc]}
        contentUrl={null}
        onClose={vi.fn()}
        loadContent={loadContent}
      />
    );
    expect(screen.getByText('Unable to resolve secure document stream.')).toBeInTheDocument();
  });
});
