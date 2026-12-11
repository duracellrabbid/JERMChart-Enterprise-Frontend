import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { DOCUMENT_FAMILY_OPTIONS, formatDocumentFamily } from '../../utils/documentFamilies';
import { DocumentUploadDrawer } from '../../components/docstore/DocumentUploadDrawer';
import { ScopeSecurityHeader } from '../../components/knowledge/ScopeSecurityHeader';

describe('DOCUMENT_FAMILY_OPTIONS consistency', () => {
  it('includes all canonical fiduciary document families with distinct human-readable labels', () => {
    const values = DOCUMENT_FAMILY_OPTIONS.map((opt) => opt.value);
    expect(values).toEqual([
      'trust_deed',
      'deed_of_amendment',
      'deed_of_variation',
      'letter_of_wishes',
      'resolution_kyc',
      'minutes',
      'tax_legal_guidance',
      'correspondence',
      'general',
    ]);

    expect(formatDocumentFamily('resolution_kyc')).toBe('Board / Trustee Resolution & KYC');
    expect(formatDocumentFamily('minutes')).toBe('Meeting Minutes');
    expect(formatDocumentFamily('trust_deed')).toBe('Trust Deed');
    expect(formatDocumentFamily('custom_fiduciary_record')).toBe('Custom Fiduciary Record');
    expect(formatDocumentFamily('   ')).toBe('');
  });

  it('exposes the exact same options in DocumentUploadDrawer and ScopeSecurityHeader', () => {
    const expectedValues = DOCUMENT_FAMILY_OPTIONS.map((opt) => opt.value);

    const { unmount } = render(
      <DocumentUploadDrawer
        isOpen={true}
        onClose={vi.fn()}
        activeTrustId="trust_1"
        documents={[]}
        onUpload={vi.fn().mockResolvedValue(undefined)}
      />
    );
    const drawerSelect = screen.getByLabelText(/document family/i);
    const drawerOptionValues = within(drawerSelect)
      .getAllByRole('option')
      .map((opt) => (opt as HTMLOptionElement).value)
      .filter(Boolean);
    expect(drawerOptionValues).toEqual(expectedValues);
    unmount();

    render(
      <ScopeSecurityHeader
        trusts={[]}
        activeScope={{ kind: 'ORG_REFERENCE' }}
        egressMode="zero_egress_local"
        includeSuperseded={false}
        documentFamily={null}
        onToggleIncludeSuperseded={vi.fn()}
        onChangeDocumentFamily={vi.fn()}
      />
    );
    const headerSelect = screen.getByLabelText(/document family/i);
    const headerOptionValues = within(headerSelect)
      .getAllByRole('option')
      .map((opt) => (opt as HTMLOptionElement).value);
    expect(headerOptionValues).toEqual(['', ...expectedValues]);
  });
});
