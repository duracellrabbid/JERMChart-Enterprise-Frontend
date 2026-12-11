/**
 * Canonical Fiduciary Document Family options and formatting helpers
 * shared across upload, ingestion, vault views, viewer, and research filter UIs.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

export const DOCUMENT_FAMILY_OPTIONS = [
  { value: 'trust_deed', label: 'Trust Deed' },
  { value: 'deed_of_amendment', label: 'Deed of Amendment' },
  { value: 'deed_of_variation', label: 'Deed of Variation' },
  { value: 'letter_of_wishes', label: 'Letter of Wishes' },
  { value: 'resolution_kyc', label: 'Board / Trustee Resolution & KYC' },
  { value: 'minutes', label: 'Meeting Minutes' },
  { value: 'tax_legal_guidance', label: 'Tax / Legal Guidance' },
  { value: 'correspondence', label: 'Correspondence' },
  { value: 'general', label: 'General' },
] as const;

const DOCUMENT_FAMILY_LABELS = new Map<string, string>(
  DOCUMENT_FAMILY_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function formatDocumentFamily(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  const known = DOCUMENT_FAMILY_LABELS.get(trimmed);
  if (known) {
    return known;
  }
  return trimmed
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
