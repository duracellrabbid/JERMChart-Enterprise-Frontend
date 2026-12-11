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
import type { CitationBBox, ViewerHighlightCitation } from '../../types/knowledge';
import { formatDocumentFamily } from '../../utils/documentFamilies';
import { useAccessibleModal } from '../common/useAccessibleModal';

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/tiff']);
const MIN_SCALE = 0.5;
const MAX_SCALE = 2.5;
const SCALE_STEP = 0.25;

export interface NormalizedBBoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SandboxedDocumentViewerProps {
  document: DocstoreDocument | null;
  documents?: DocstoreDocument[];
  lineage?: DocumentLineageNode[];
  contentUrl: string | null;
  onClose: () => void;
  onSelectDocument?: (doc: DocstoreDocument) => void;
  loadContent?: (url: string, signal?: AbortSignal) => Promise<Blob | ArrayBuffer>;
  inline?: boolean;
  highlightCitation?: ViewerHighlightCitation | null;
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function toPercent(value: number): string {
  return `${Number((value * 100).toFixed(4))}%`;
}

function clampNormalizedRect(
  left: number,
  top: number,
  width: number,
  height: number
): NormalizedBBoxRect | null {
  const nums = [left, top, width, height];
  if (nums.some((n) => !Number.isFinite(n)) || width <= 0 || height <= 0) {
    return null;
  }
  const clampedLeft = clampUnit(left);
  const clampedTop = clampUnit(top);
  return {
    left: clampedLeft,
    top: clampedTop,
    width: Math.min(1 - clampedLeft, width),
    height: Math.min(1 - clampedTop, height),
  };
}

function extractRecordBbox(bbox: Record<string, number>): NormalizedBBoxRect | null {
  if ('l' in bbox && 't' in bbox && 'r' in bbox && 'b' in bbox) {
    return clampNormalizedRect(bbox.l, bbox.t, bbox.r - bbox.l, bbox.b - bbox.t);
  }
  if ('x0' in bbox && 'y0' in bbox && 'x1' in bbox && 'y1' in bbox) {
    return clampNormalizedRect(bbox.x0, bbox.y0, bbox.x1 - bbox.x0, bbox.y1 - bbox.y0);
  }
  if ('x' in bbox && 'y' in bbox && 'width' in bbox && 'height' in bbox) {
    return clampNormalizedRect(bbox.x, bbox.y, bbox.width, bbox.height);
  }
  if ('left' in bbox && 'top' in bbox && 'width' in bbox && 'height' in bbox) {
    return clampNormalizedRect(bbox.left, bbox.top, bbox.width, bbox.height);
  }
  return null;
}

export function normalizeCitationBbox(bbox?: CitationBBox | null): NormalizedBBoxRect | null {
  if (!bbox) {
    return null;
  }
  if (Array.isArray(bbox)) {
    const [x0, y0, x1, y1] = bbox;
    return clampNormalizedRect(x0, y0, x1 - x0, y1 - y0);
  }
  return extractRecordBbox(bbox);
}

function clampPageNumber(page: number, numPages: number): number {
  if (numPages <= 0) {
    return Math.max(1, page);
  }
  return Math.min(Math.max(1, page), numPages);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function usePdfKeyboardNavigation(
  active: boolean,
  numPages: number,
  setPageNumber: React.Dispatch<React.SetStateAction<number>>
): void {
  useEffect(() => {
    if (!active || numPages <= 0) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPageNumber((p) => Math.max(1, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPageNumber((p) => Math.min(numPages, p + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active, numPages, setPageNumber]);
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
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  targetPage?: number
) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1);
  const [renderError, setRenderError] = useState<string | null>(null);
  const targetPageRef = useRef(targetPage);
  targetPageRef.current = targetPage;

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
        const initialPage = clampPageNumber(targetPageRef.current ?? 1, loadedDoc.numPages);
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setPageNumber(initialPage);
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
    if (!pdfDoc || targetPage === undefined) {
      return;
    }
    setPageNumber(clampPageNumber(targetPage, numPages));
  }, [pdfDoc, numPages, targetPage]);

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
  onJumpToPage: (page: number) => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
}

const PdfToolbar: React.FC<PdfToolbarProps> = ({
  pageNumber,
  numPages,
  scale,
  onPrevPage,
  onNextPage,
  onJumpToPage,
  onZoomOut,
  onZoomIn,
}) => {
  const [pageInput, setPageInput] = useState(String(pageNumber));

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  const effectiveTotalPages = numPages || 1;

  const commitPageInput = () => {
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isFinite(parsed)) {
      setPageInput(String(pageNumber));
      return;
    }
    const clamped = clampPageNumber(parsed, effectiveTotalPages);
    setPageInput(String(clamped));
    if (clamped !== pageNumber) {
      onJumpToPage(clamped);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitPageInput();
    }
  };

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
          Page {pageNumber} of {effectiveTotalPages}
        </span>
        <input
          type="number"
          min={1}
          max={effectiveTotalPages}
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onKeyDown={handleInputKeyDown}
          onBlur={commitPageInput}
          aria-label="Jump to page"
          className="w-12 px-1.5 py-0.5 text-center text-xs font-tabular bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
        />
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

interface CitationProvenanceBarProps {
  doc: DocstoreDocument;
  highlightCitation: ViewerHighlightCitation;
}

const CitationProvenanceBar: React.FC<CitationProvenanceBarProps> = ({
  doc,
  highlightCitation,
}) => {
  const corpusType = highlightCitation.corpusType ?? doc.corpus_type;
  const isTrustVault = corpusType === 'CLIENT_TRUST';
  const isSuperseded = doc.status === 'SUPERSEDED';
  const pageLabel = highlightCitation.clauseRef
    ? `${highlightCitation.clauseRef} · Page ${highlightCitation.page}`
    : `Page ${highlightCitation.page}`;

  return (
    <div
      data-testid="viewer-provenance-bar"
      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-surface-card border-b border-border-subtle text-[11px]"
    >
      <div className="flex items-center gap-2">
        <span
          className={`px-2 py-0.5 font-semibold rounded-sm border ${
            isTrustVault
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
              : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700'
          }`}
        >
          {isTrustVault ? 'Trust Vault' : 'Org Reference'}
        </span>
        <span
          className={`px-2 py-0.5 font-semibold rounded-sm border ${
            isSuperseded
              ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50'
              : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
          }`}
        >
          {isSuperseded ? 'SUPERSEDED' : 'ACTIVE'}
        </span>
      </div>
      <span className="font-tabular font-medium text-text-muted">{pageLabel}</span>
    </div>
  );
};

interface ViewerViewportProps {
  doc: DocstoreDocument;
  loading: boolean;
  error: string | null;
  imageUrl: string | null;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  highlightRect: NormalizedBBoxRect | null;
}

const ViewerViewport: React.FC<ViewerViewportProps> = ({
  doc,
  loading,
  error,
  imageUrl,
  canvasRef,
  highlightRect,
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
        <div className="relative inline-block">
          <canvas
            ref={canvasRef}
            data-testid="pdf-canvas"
            className="shadow-lg border border-border-subtle bg-white block"
          />
          {highlightRect && (
            <div
              data-testid="pdf-citation-highlight"
              aria-label="Highlighted citation region"
              className="absolute pointer-events-none rounded-[2px]"
              style={{
                left: toPercent(highlightRect.left),
                top: toPercent(highlightRect.top),
                width: toPercent(highlightRect.width),
                height: toPercent(highlightRect.height),
                backgroundColor: 'rgba(217, 119, 6, 0.18)',
                border: '1.5px solid #d97706',
              }}
            />
          )}
        </div>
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

interface ViewerShellBodyProps {
  doc: DocstoreDocument;
  governingDoc: DocstoreDocument | null;
  highlightCitation?: ViewerHighlightCitation | null;
  highlightRect: NormalizedBBoxRect | null;
  isPdf: boolean;
  pageNumber: number;
  numPages: number;
  scale: number;
  loading: boolean;
  combinedError: string | null;
  imageUrl: string | null;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onClose: () => void;
  onSelectDocument?: (doc: DocstoreDocument) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onJumpToPage: (page: number) => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
}

const ViewerShellBody: React.FC<ViewerShellBodyProps> = ({
  doc,
  governingDoc,
  highlightCitation,
  highlightRect,
  isPdf,
  pageNumber,
  numPages,
  scale,
  loading,
  combinedError,
  imageUrl,
  canvasRef,
  onClose,
  onSelectDocument,
  onPrevPage,
  onNextPage,
  onJumpToPage,
  onZoomOut,
  onZoomIn,
}) => {
  return (
    <>
      <div className="flex items-center justify-between px-6 py-3.5 border-b border-border-subtle">
        <div className="min-w-0">
          <h2
            id="sandboxed-viewer-title"
            className="font-chancery text-base font-semibold text-text-primary truncate"
          >
            {doc.title}
          </h2>
          <p className="text-[11px] text-text-muted font-mono truncate">
            {doc.filename} · v{doc.version} · {formatDocumentFamily(doc.document_family)}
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

      {highlightCitation && (
        <CitationProvenanceBar doc={doc} highlightCitation={highlightCitation} />
      )}

      {doc.status === 'SUPERSEDED' && (
        <SupersessionBanner governingDoc={governingDoc} onJump={onSelectDocument} />
      )}

      {isPdf && (
        <PdfToolbar
          pageNumber={pageNumber}
          numPages={numPages}
          scale={scale}
          onPrevPage={onPrevPage}
          onNextPage={onNextPage}
          onJumpToPage={onJumpToPage}
          onZoomOut={onZoomOut}
          onZoomIn={onZoomIn}
        />
      )}

      <div className="flex-1 overflow-auto bg-surface-bg">
        <ViewerViewport
          doc={doc}
          loading={loading}
          error={combinedError}
          imageUrl={imageUrl}
          canvasRef={canvasRef}
          highlightRect={highlightRect}
        />
      </div>
    </>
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
  inline = false,
  highlightCitation = null,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen: Boolean(doc) && !inline, onClose });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { pdfBuffer, imageUrl, loading, error } = useDocumentPayload(doc, contentUrl, loadContent);
  const { numPages, pageNumber, setPageNumber, scale, setScale, renderError } =
    usePdfCanvasRenderer(pdfBuffer, canvasRef, highlightCitation?.page);

  const isPdfActive = Boolean(doc && doc.mime_type === 'application/pdf' && contentUrl !== null);
  usePdfKeyboardNavigation(isPdfActive, numPages, setPageNumber);

  const governingDoc = useMemo(() => {
    if (!doc) {
      return null;
    }
    return findGoverningDocument(doc, documents, lineage);
  }, [doc, documents, lineage]);

  const highlightRect = useMemo(() => {
    if (!highlightCitation || pageNumber !== highlightCitation.page) {
      return null;
    }
    return normalizeCitationBbox(highlightCitation.bbox);
  }, [highlightCitation, pageNumber]);

  if (!doc) {
    return null;
  }

  const streamError = contentUrl === null ? 'Unable to resolve secure document stream.' : null;

  const body = (
    <ViewerShellBody
      doc={doc}
      governingDoc={governingDoc}
      highlightCitation={highlightCitation}
      highlightRect={highlightRect}
      isPdf={isPdfActive}
      pageNumber={pageNumber}
      numPages={numPages}
      scale={scale}
      loading={loading}
      combinedError={streamError || error || renderError}
      imageUrl={imageUrl}
      canvasRef={canvasRef}
      onClose={onClose}
      onSelectDocument={onSelectDocument}
      onPrevPage={() => setPageNumber((p) => Math.max(1, p - 1))}
      onNextPage={() => setPageNumber((p) => Math.min(numPages, p + 1))}
      onJumpToPage={(nextPage) => setPageNumber(nextPage)}
      onZoomOut={() => setScale((s) => Math.max(MIN_SCALE, Number((s - SCALE_STEP).toFixed(2))))}
      onZoomIn={() => setScale((s) => Math.min(MAX_SCALE, Number((s + SCALE_STEP).toFixed(2))))}
    />
  );

  if (inline) {
    return (
      <div
        data-testid="sandboxed-viewer-inline"
        className="h-full w-full bg-surface-panel flex flex-col overflow-hidden"
      >
        {body}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandboxed-viewer-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {body}
      </div>
    </div>
  );
};
