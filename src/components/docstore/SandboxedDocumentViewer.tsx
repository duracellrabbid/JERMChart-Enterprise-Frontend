/**
 * Sandboxed Document Viewer rendering PDFs via pdfjs-dist <canvas> and images via Blob URLs.
 * Never uses <iframe src> or dangerouslySetInnerHTML.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (no complex regex).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { fetchDocumentContentBlob } from '../../services/docstoreApi';
import type { DocstoreDocument, DocumentLineageNode } from '../../types/docstore';
import { useAccessibleModal } from '../common/useAccessibleModal';

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/tiff']);
const MIN_SCALE = 0.5;
const MAX_SCALE = 2.5;
const SCALE_STEP = 0.25;

export interface SandboxedDocumentViewerProps {
  document: DocstoreDocument | null;
  documents?: DocstoreDocument[];
  lineage?: DocumentLineageNode[];
  contentUrl: string | null;
  onClose: () => void;
  onSelectDocument?: (doc: DocstoreDocument) => void;
  loadContent?: (url: string, signal?: AbortSignal) => Promise<Blob | ArrayBuffer>;
}

function ensurePdfWorkerConfigured(): void {
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }
}

async function toArrayBuffer(payload: Blob | ArrayBuffer): Promise<ArrayBuffer> {
  if (payload instanceof ArrayBuffer) {
    return payload;
  }
  return payload.arrayBuffer();
}

function toBlob(payload: Blob | ArrayBuffer, mimeType: string): Blob {
  if (payload instanceof Blob) {
    return payload;
  }
  return new Blob([payload], { type: mimeType });
}

function walkForwardSupersession(
  startId: string,
  documents: DocstoreDocument[]
): DocstoreDocument | null {
  const visited = new Set<string>([startId]);
  let currentId = startId;
  let latest: DocstoreDocument | null = null;

  while (currentId) {
    const next = documents.find(
      (item) =>
        item.supersedes_doc_id === currentId &&
        item.status !== 'DELETED' &&
        !visited.has(item.id)
    );
    if (!next) {
      break;
    }
    visited.add(next.id);
    latest = next;
    currentId = next.id;
  }

  return latest;
}

export function findGoverningDocument(
  doc: DocstoreDocument,
  documents: DocstoreDocument[],
  lineage: DocumentLineageNode[]
): DocstoreDocument | null {
  if (doc.status !== 'SUPERSEDED') {
    return null;
  }

  const forwardMatch = walkForwardSupersession(doc.id, documents);
  if (forwardMatch) {
    return forwardMatch;
  }

  const activeLineageNode = lineage.find(
    (node) => node.status === 'ACTIVE' && node.doc_id !== doc.id
  );
  if (!activeLineageNode) {
    return null;
  }

  return documents.find((item) => item.id === activeLineageNode.doc_id) ?? null;
}

interface LoadedPayloadResult {
  pdfBuffer: ArrayBuffer | null;
  imageUrl: string | null;
}

async function loadDocumentPayload(
  doc: DocstoreDocument,
  contentUrl: string,
  signal: AbortSignal,
  loadContent: (url: string, signal?: AbortSignal) => Promise<Blob | ArrayBuffer>
): Promise<LoadedPayloadResult> {
  const payload = await loadContent(contentUrl, signal);
  if (signal.aborted) {
    return { pdfBuffer: null, imageUrl: null };
  }
  if (doc.mime_type === 'application/pdf') {
    const buffer = await toArrayBuffer(payload);
    return signal.aborted ? { pdfBuffer: null, imageUrl: null } : { pdfBuffer: buffer, imageUrl: null };
  }
  if (IMAGE_MIME_TYPES.has(doc.mime_type)) {
    const imageUrl = URL.createObjectURL(toBlob(payload, doc.mime_type));
    return { pdfBuffer: null, imageUrl };
  }
  return { pdfBuffer: null, imageUrl: null };
}

function useDocumentPayload(
  doc: DocstoreDocument | null,
  contentUrl: string | null,
  loadContent: (url: string, signal?: AbortSignal) => Promise<Blob | ArrayBuffer>
) {
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!doc || !contentUrl) {
      setPdfBuffer(null);
      setImageUrl(null);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let createdObjectUrl: string | null = null;

    const run = async () => {
      setLoading(true);
      setError(null);
      setPdfBuffer(null);
      setImageUrl(null);

      try {
        const result = await loadDocumentPayload(doc, contentUrl, controller.signal, loadContent);
        if (controller.signal.aborted) {
          return;
        }
        createdObjectUrl = result.imageUrl;
        setPdfBuffer(result.pdfBuffer);
        setImageUrl(result.imageUrl);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Failed to load document content');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void run();

    return () => {
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [doc, contentUrl, loadContent]);

  return { pdfBuffer, imageUrl, loading, error };
}

async function renderPdfPageToCanvas(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  canvas: HTMLCanvasElement,
  isCancelled: () => boolean,
  onTaskCreated: (task: RenderTask) => void
): Promise<void> {
  const page = await pdfDoc.getPage(pageNumber);
  if (isCancelled()) {
    return;
  }
  const viewport = page.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const canvasContext = canvas.getContext('2d') ?? undefined;
  const renderTask = page.render({ canvasContext, canvas, viewport });
  onTaskCreated(renderTask);
  await renderTask.promise;
}

function usePdfCanvasRenderer(
  pdfBuffer: ArrayBuffer | null,
  canvasRef: React.RefObject<HTMLCanvasElement | null>
) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    if (!pdfBuffer) {
      setPdfDoc(null);
      setNumPages(0);
      setPageNumber(1);
      setRenderError(null);
      return;
    }

    let cancelled = false;
    ensurePdfWorkerConfigured();

    const loadingTask = pdfjsLib.getDocument({ data: pdfBuffer.slice(0) });
    loadingTask.promise
      .then((loadedDoc) => {
        if (cancelled) {
          void loadingTask.destroy?.();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setPageNumber(1);
        setScale(1);
        setRenderError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Failed to parse PDF document');
        }
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy?.();
    };
  }, [pdfBuffer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdfDoc || !canvas) {
      return;
    }

    let cancelled = false;
    let renderTask: RenderTask | null = null;

    renderPdfPageToCanvas(
      pdfDoc,
      pageNumber,
      scale,
      canvas,
      () => cancelled,
      (task) => {
        renderTask = task;
      }
    ).catch((err: unknown) => {
      if (!cancelled) {
        setRenderError(err instanceof Error ? err.message : 'Failed to render PDF page');
      }
    });

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pdfDoc, pageNumber, scale, canvasRef]);

  return { numPages, pageNumber, setPageNumber, scale, setScale, renderError };
}

interface SupersessionBannerProps {
  governingDoc: DocstoreDocument | null;
  onJump?: (doc: DocstoreDocument) => void;
}

const SupersessionBanner: React.FC<SupersessionBannerProps> = ({ governingDoc, onJump }) => {
  return (
    <div
      role="status"
      data-testid="supersession-banner"
      className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
        <span>
          This document has been superseded by a newer governing version and is retained for
          historical audit reference only.
        </span>
      </div>

      {governingDoc && onJump && (
        <button
          type="button"
          onClick={() => onJump(governingDoc)}
          className="px-3 py-1.5 text-xs font-semibold rounded-sm bg-amber-700 hover:bg-amber-800 text-white transition cursor-pointer"
        >
          Jump to Governing Document
        </button>
      )}
    </div>
  );
};

interface PdfToolbarProps {
  pageNumber: number;
  numPages: number;
  scale: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
}

const PdfToolbar: React.FC<PdfToolbarProps> = ({
  pageNumber,
  numPages,
  scale,
  onPrevPage,
  onNextPage,
  onZoomOut,
  onZoomIn,
}) => {
  return (
    <div className="flex items-center justify-between px-6 py-2 bg-surface-card border-b border-border-subtle text-xs">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevPage}
          disabled={pageNumber <= 1}
          aria-label="Previous page"
          className="p-1.5 rounded-sm border border-border-subtle bg-surface-panel hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="font-tabular text-text-muted">
          Page {pageNumber} of {numPages || 1}
        </span>
        <button
          type="button"
          onClick={onNextPage}
          disabled={pageNumber >= numPages}
          aria-label="Next page"
          className="p-1.5 rounded-sm border border-border-subtle bg-surface-panel hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onZoomOut}
          disabled={scale <= MIN_SCALE}
          aria-label="Zoom out"
          className="p-1.5 rounded-sm border border-border-subtle bg-surface-panel hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="font-tabular text-text-muted w-12 text-center">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          disabled={scale >= MAX_SCALE}
          aria-label="Zoom in"
          className="p-1.5 rounded-sm border border-border-subtle bg-surface-panel hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface ViewerViewportProps {
  doc: DocstoreDocument;
  loading: boolean;
  error: string | null;
  imageUrl: string | null;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

const ViewerViewport: React.FC<ViewerViewportProps> = ({
  doc,
  loading,
  error,
  imageUrl,
  canvasRef,
}) => {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-text-muted gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-accent-primary" />
        <span className="text-xs">Decrypting document preview...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="m-6 p-4 rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-300">
        {error}
      </div>
    );
  }

  if (doc.mime_type === 'application/pdf') {
    return (
      <div className="flex justify-center p-6 overflow-auto">
        <canvas
          ref={canvasRef}
          data-testid="pdf-canvas"
          className="shadow-lg border border-border-subtle bg-white"
        />
      </div>
    );
  }

  if (IMAGE_MIME_TYPES.has(doc.mime_type) && imageUrl) {
    return (
      <div className="flex justify-center p-6 overflow-auto">
        <img
          src={imageUrl}
          alt={doc.title}
          className="max-w-full max-h-[70vh] object-contain shadow-lg border border-border-subtle"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 text-xs text-text-muted gap-2">
      <FileText className="w-8 h-8 text-text-dim" />
      <span>Preview is not supported for {doc.mime_type}.</span>
    </div>
  );
};

export const SandboxedDocumentViewer: React.FC<SandboxedDocumentViewerProps> = ({
  document: doc,
  documents = [],
  lineage = [],
  contentUrl,
  onClose,
  onSelectDocument,
  loadContent = fetchDocumentContentBlob,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen: Boolean(doc), onClose });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { pdfBuffer, imageUrl, loading, error } = useDocumentPayload(doc, contentUrl, loadContent);
  const { numPages, pageNumber, setPageNumber, scale, setScale, renderError } =
    usePdfCanvasRenderer(pdfBuffer, canvasRef);

  const governingDoc = useMemo(() => {
    if (!doc) {
      return null;
    }
    return findGoverningDocument(doc, documents, lineage);
  }, [doc, documents, lineage]);

  if (!doc) {
    return null;
  }

  const combinedError = error || renderError;
  const isPdf = doc.mime_type === 'application/pdf';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandboxed-viewer-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-border-subtle">
          <div>
            <h2
              id="sandboxed-viewer-title"
              className="font-chancery text-base font-semibold text-text-primary"
            >
              {doc.title}
            </h2>
            <p className="text-[11px] text-text-muted font-mono">
              {doc.filename} · v{doc.version} · {doc.document_family}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="p-1.5 rounded-sm text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {doc.status === 'SUPERSEDED' && (
          <SupersessionBanner governingDoc={governingDoc} onJump={onSelectDocument} />
        )}

        {isPdf && (
          <PdfToolbar
            pageNumber={pageNumber}
            numPages={numPages}
            scale={scale}
            onPrevPage={() => setPageNumber((p) => Math.max(1, p - 1))}
            onNextPage={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            onZoomOut={() => setScale((s) => Math.max(MIN_SCALE, Number((s - SCALE_STEP).toFixed(2))))}
            onZoomIn={() => setScale((s) => Math.min(MAX_SCALE, Number((s + SCALE_STEP).toFixed(2))))}
          />
        )}

        <div className="flex-1 overflow-auto bg-surface-bg">
          <ViewerViewport
            doc={doc}
            loading={loading}
            error={combinedError}
            imageUrl={imageUrl}
            canvasRef={canvasRef}
          />
        </div>
      </div>
    </div>
  );
};
