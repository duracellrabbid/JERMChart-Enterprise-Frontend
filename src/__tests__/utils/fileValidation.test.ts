import { describe, it, expect } from 'vitest';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  UPLOAD_ACCEPT_ATTRIBUTE,
  validateUploadFile,
} from '../../utils/fileValidation';

describe('fileValidation (Rule 5 linear validator)', () => {
  it('exports 50 MB cap and expected allowed extensions', () => {
    expect(MAX_UPLOAD_BYTES).toBe(50 * 1024 * 1024);
    expect(Array.from(ALLOWED_UPLOAD_EXTENSIONS)).toEqual([
      '.pdf',
      '.docx',
      '.xlsx',
      '.png',
      '.jpg',
      '.jpeg',
      '.tif',
      '.tiff',
    ]);
    expect(UPLOAD_ACCEPT_ATTRIBUTE).toBe('.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.tif,.tiff');
  });

  it('rejects missing extension, unsupported types, empty files, and >50 MB files', () => {
    expect(validateUploadFile(new File(['data'], 'noextension'))).toMatch(/valid extension/i);
    expect(validateUploadFile(new File(['data'], '.hidden'))).toMatch(/valid extension/i);
    expect(validateUploadFile(new File(['data'], 'trailing.'))).toMatch(/valid extension/i);
    expect(validateUploadFile(new File(['data'], 'malware.exe'))).toMatch(/unsupported file type/i);
    expect(validateUploadFile(new File(['text'], 'notes.txt'))).toMatch(/unsupported file type/i);
    expect(validateUploadFile(new File([], 'empty.pdf'))).toMatch(/empty/i);

    const oversized = new File(['x'], 'huge.pdf');
    Object.defineProperty(oversized, 'size', { value: MAX_UPLOAD_BYTES + 1 });
    expect(validateUploadFile(oversized)).toMatch(/50 MB/i);
  });

  it('accepts valid PDF, DOCX, XLSX, and image scan files case-insensitively', () => {
    expect(validateUploadFile(new File(['%PDF-1.4'], 'deed.pdf'))).toBeNull();
    expect(validateUploadFile(new File(['PK'], 'amendment.DOCX'))).toBeNull();
    expect(validateUploadFile(new File(['PK'], 'schedule.xlsx'))).toBeNull();
    expect(validateUploadFile(new File(['png'], 'scan.png'))).toBeNull();
    expect(validateUploadFile(new File(['jpg'], 'scan.jpg'))).toBeNull();
    expect(validateUploadFile(new File(['jpeg'], 'scan.JPEG'))).toBeNull();
    expect(validateUploadFile(new File(['tif'], 'scan.tif'))).toBeNull();
    expect(validateUploadFile(new File(['tiff'], 'scan.tiff'))).toBeNull();
  });
});
