import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as pdfjsLib from 'pdfjs-dist';
import { SandboxedDocumentViewer } from '../SandboxedDocumentViewer';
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
});
