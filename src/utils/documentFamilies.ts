/**
 * Canonical Fiduciary Document Family options shared across upload, ingestion, and research filter UIs.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

export const DOCUMENT_FAMILY_OPTIONS = [
  { value: 'trust_deed', label: 'Trust Deed' },
  { value: 'deed_of_amendment', label: 'Deed of Amendment' },
  { value: 'deed_of_variation', label: 'Deed of Variation' },
  { value: 'letter_of_wishes', label: 'Letter of Wishes' },
  { value: 'resolution_kyc', label: 'Resolution / KYC' },
  { value: 'minutes', label: 'Minutes & Resolutions' },
  { value: 'tax_legal_guidance', label: 'Tax / Legal Guidance' },
  { value: 'correspondence', label: 'Correspondence' },
  { value: 'general', label: 'General' },
] as const;
