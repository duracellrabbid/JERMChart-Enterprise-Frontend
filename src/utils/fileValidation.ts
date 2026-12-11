/**
 * Linear, ReDoS-free upload file validation shared across Docstore and Ingestion forms.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.xlsx',
  '.png',
  '.jpg',
  '.jpeg',
  '.tif',
  '.tiff',
]);

export const UPLOAD_ACCEPT_ATTRIBUTE = '.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.tif,.tiff';

export function validateUploadFile(file: File): string | null {
  const name = file.name.trim();
  const dotIndex = name.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === name.length - 1) {
    return 'File must include a valid extension (.pdf, .docx, .xlsx, or image scan).';
  }
  const ext = name.slice(dotIndex).toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return `Unsupported file type (${ext}). Allowed: PDF, DOCX, XLSX, PNG, JPG, TIFF.`;
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File exceeds the 50 MB maximum upload size.';
  }
  return null;
}
