import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { OnboardEnterpriseModal } from '../../super-admin/components/dashboard/OnboardEnterpriseModal';
import * as superAdminApi from '../../super-admin/services/superAdminApi';
import * as enterpriseApi from '../../services/enterpriseApi';

describe('OnboardEnterpriseModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(enterpriseApi, 'getSystemEnvironment').mockResolvedValue({
      environment: 'local_dev',
      label: 'Local Testing',
    });
  });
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

  it('displays error and prevents submission when admin email is from a public domain', async () => {
    const onSubmit = vi.fn();
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="acmeglobal.com"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    fireEvent.change(screen.getByLabelText(/Enterprise Legal Name/i), { target: { value: 'Acme Global Corp' } });
    fireEvent.change(screen.getByLabelText(/Operating Address/i), { target: { value: '123 Acme Way' } });
    fireEvent.change(screen.getByLabelText(/Billing Address/i), { target: { value: '123 Acme Way' } });
    fireEvent.change(screen.getByLabelText(/Billing Email/i), { target: { value: 'billing@acmeglobal.com' } });
    fireEvent.change(screen.getByLabelText(/Designated Main Admin Name/i), { target: { value: 'Alice Admin' } });
    fireEvent.change(screen.getByLabelText(/Main Admin Email/i), { target: { value: 'alice@gmail.com' } });
    fireEvent.change(screen.getByLabelText(/Super Admin TOTP/i), { target: { value: '123456' } });

    expect(screen.getByText(/Main Admin Email cannot use a public consumer domain/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Stage Enterprise/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('displays error and prevents submission when admin email domain does not match corporate domain', async () => {
    const onSubmit = vi.fn();
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="acmeglobal.com"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    fireEvent.change(screen.getByLabelText(/Enterprise Legal Name/i), { target: { value: 'Acme Global Corp' } });
    fireEvent.change(screen.getByLabelText(/Operating Address/i), { target: { value: '123 Acme Way' } });
    fireEvent.change(screen.getByLabelText(/Billing Address/i), { target: { value: '123 Acme Way' } });
    fireEvent.change(screen.getByLabelText(/Billing Email/i), { target: { value: 'billing@acmeglobal.com' } });
    fireEvent.change(screen.getByLabelText(/Designated Main Admin Name/i), { target: { value: 'Alice Admin' } });
    fireEvent.change(screen.getByLabelText(/Main Admin Email/i), { target: { value: 'alice@otherdomain.com' } });
    fireEvent.change(screen.getByLabelText(/Super Admin TOTP/i), { target: { value: '123456' } });

    expect(screen.getByText(/Main Admin Email domain must match corporate domain/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Stage Enterprise/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('allows manual entry in the mock DNS record textarea', () => {
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const devTextarea = screen.getByLabelText(/Simulated DNS TXT Record/i);
    fireEvent.change(devTextarea, { target: { value: 'jermchart-verification=custom123' } });
    expect(devTextarea).toHaveValue('jermchart-verification=custom123');
  });

  it('handles auto-fill failure silently when API rejects in non-production mode', async () => {
    vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockRejectedValue(new Error('Network error'));

    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="acmefailure.com"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const autoFillBtn = screen.getByRole('button', { name: /Auto-fill Valid Token/i });
    fireEvent.click(autoFillBtn);

    await waitFor(() => {
      expect(screen.getByLabelText(/Simulated DNS TXT Record/i)).toHaveValue('');
    });
  });

  it('early returns on auto-fill when domain is empty or public domain', () => {
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const autoFillBtn = screen.getByRole('button', { name: /Auto-fill Valid Token/i });
    fireEvent.click(autoFillBtn);
    expect(screen.getByLabelText(/Simulated DNS TXT Record/i)).toHaveValue('');
  });

  it('early returns on submit when form is disabled', () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="gmail.com"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    const form = container.querySelector('form')!;
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows simulated DNS textarea in runtime UAT environment and requires value', async () => {
    vi.spyOn(enterpriseApi, 'getSystemEnvironment').mockResolvedValueOnce({
      environment: 'uat',
      label: 'UAT',
    });

    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="uatcorp.com"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    const devTextarea = await screen.findByLabelText(/Simulated DNS TXT Record/i);
    expect(devTextarea).toBeRequired();

    fireEvent.change(screen.getByLabelText(/Enterprise Legal Name/i), { target: { value: 'UAT Corp' } });
    fireEvent.change(screen.getByLabelText(/Operating Address/i), { target: { value: '1 UAT Ave' } });
    fireEvent.change(screen.getByLabelText(/Billing Address/i), { target: { value: '1 UAT Ave' } });
    fireEvent.change(screen.getByLabelText(/Billing Email/i), { target: { value: 'billing@uatcorp.com' } });
    fireEvent.change(screen.getByLabelText(/Designated Main Admin Name/i), { target: { value: 'UAT Admin' } });
    fireEvent.change(screen.getByLabelText(/Main Admin Email/i), { target: { value: 'admin@uatcorp.com' } });
    fireEvent.change(screen.getByLabelText(/Super Admin TOTP Authorization/i), { target: { value: '123456' } });

    const submitBtn = screen.getByRole('button', { name: /Stage Enterprise Onboarding/i });
    expect(submitBtn).toBeDisabled();

    fireEvent.change(devTextarea, { target: { value: 'jermchart-verification=uat123' } });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ dev_mock_dns_record: 'jermchart-verification=uat123' }),
        '123456'
      );
    });
  });

  it('hides simulated DNS textarea and omits dev_mock_dns_record in runtime production environment', async () => {
    vi.spyOn(enterpriseApi, 'getSystemEnvironment').mockResolvedValueOnce({
      environment: 'production',
      label: null,
    });

    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        initialDomain="prodcorp.com"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    await waitFor(() => {
      expect(screen.queryByLabelText(/Simulated DNS TXT Record/i)).not.toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Enterprise Legal Name/i), { target: { value: 'Prod Corp' } });
    fireEvent.change(screen.getByLabelText(/Operating Address/i), { target: { value: '1 Prod Plaza' } });
    fireEvent.change(screen.getByLabelText(/Billing Address/i), { target: { value: '1 Prod Plaza' } });
    fireEvent.change(screen.getByLabelText(/Billing Email/i), { target: { value: 'billing@prodcorp.com' } });
    fireEvent.change(screen.getByLabelText(/Designated Main Admin Name/i), { target: { value: 'Prod Admin' } });
    fireEvent.change(screen.getByLabelText(/Main Admin Email/i), { target: { value: 'admin@prodcorp.com' } });
    fireEvent.change(screen.getByLabelText(/Super Admin TOTP Authorization/i), { target: { value: '654321' } });

    fireEvent.click(screen.getByRole('button', { name: /Stage Enterprise Onboarding/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Prod Corp', dev_mock_dns_record: undefined }),
        '654321'
      );
    });
  });

  it('falls back to build-time mode when getSystemEnvironment fails and ignores resolution after unmount', async () => {
    vi.spyOn(enterpriseApi, 'getSystemEnvironment').mockRejectedValueOnce(new Error('Network down'));

    const { rerender } = render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Simulated DNS TXT Record/i)).toBeInTheDocument();
    });

    // Unmount while pending request settles to cover cancellation guard
    let resolvePending!: (value: enterpriseApi.SystemEnvironmentResponse) => void;
    const pendingPromise = new Promise<enterpriseApi.SystemEnvironmentResponse>((resolve) => {
      resolvePending = resolve;
    });
    vi.spyOn(enterpriseApi, 'getSystemEnvironment').mockReturnValueOnce(pendingPromise);

    rerender(
      <OnboardEnterpriseModal
        isOpen={false}
        isLoading={false}
        errorMessage={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    const { unmount } = render(
      <OnboardEnterpriseModal
        isOpen={true}
        isLoading={false}
        errorMessage={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    unmount();
    resolvePending({ environment: 'production', label: null });
    await Promise.resolve();
  });
});
