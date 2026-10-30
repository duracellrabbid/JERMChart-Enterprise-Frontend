import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { OnboardEnterpriseModal } from '../../super-admin/components/dashboard/OnboardEnterpriseModal';
import * as superAdminApi from '../../super-admin/services/superAdminApi';

describe('OnboardEnterpriseModal', () => {
  it('renders simulated DNS textarea in non-production mode and auto-fills valid token', async () => {
    vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockResolvedValue({
      domain: 'betaholdings.com',
      record_type: 'TXT',
      host: '_jermchart-challenge.betaholdings.com',
      value: 'jermchart-verification=token987',
      prefix: 'jermchart',
    });

    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="betaholdings.com"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    // Initial domain pre-filled
    expect(screen.getByLabelText(/Corporate Email Domain/i)).toHaveValue('betaholdings.com');

    // Check dev textarea is present in test mode
    const devTextarea = screen.getByLabelText(/Simulated DNS TXT Record/i);
    expect(devTextarea).toBeInTheDocument();

    // Click auto-fill button
    const autoFillBtn = screen.getByRole('button', { name: /Auto-fill Valid Token/i });
    fireEvent.click(autoFillBtn);

    await waitFor(() => {
      expect(devTextarea).toHaveValue('jermchart-verification=token987');
    });

    // Fill remaining required fields
    fireEvent.change(screen.getByLabelText(/Enterprise Legal Name/i), { target: { value: 'Beta Holdings' } });
    fireEvent.change(screen.getByLabelText(/Operating Address/i), { target: { value: '100 Main St' } });
    fireEvent.change(screen.getByLabelText(/Billing Address/i), { target: { value: '100 Main St' } });
    fireEvent.change(screen.getByLabelText(/Billing Email/i), { target: { value: 'billing@betaholdings.com' } });
    fireEvent.change(screen.getByLabelText(/Designated Main Admin Name/i), { target: { value: 'Jane Admin' } });
    fireEvent.change(screen.getByLabelText(/Main Admin Email/i), { target: { value: 'admin@betaholdings.com' } });
    fireEvent.change(screen.getByLabelText(/Super Admin TOTP Authorization/i), { target: { value: '123456' } });

    fireEvent.click(screen.getByRole('button', { name: /Stage Enterprise Onboarding/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Beta Holdings',
        domain: 'betaholdings.com',
        dev_mock_dns_record: 'jermchart-verification=token987',
      }),
      '123456'
    );
  });

  it('displays Layer 1 public domain warning when public domain is entered', () => {
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Corporate Email Domain/i), { target: { value: 'gmail.com' } });
    expect(screen.getByText(/Public consumer email domains cannot be registered/i)).toBeInTheDocument();
  });
});
