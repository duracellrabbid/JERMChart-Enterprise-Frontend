import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { ClaimOnboardingCard } from '../../../components/auth/ClaimOnboardingCard';
import * as enterpriseApi from '../../../services/enterpriseApi';

vi.mock('../../../services/enterpriseApi');

describe('ClaimOnboardingCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders confirmation view with enterprise activation notice', () => {
    render(<ClaimOnboardingCard token="test-token-123" onComplete={vi.fn()} />);

    expect(screen.getByText(/Confirm Enterprise Onboarding/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm & Activate Enterprise/i })).toBeInTheDocument();
  });

  it('successfully verifies mutation and shows success view with proceed button', async () => {
    vi.mocked(enterpriseApi.verifyEnterpriseMutation).mockResolvedValueOnce({
      status: 'COMMITTED',
      enterprise_id: 'ent_1',
      organization_id: 'org_1',
      main_admin_id: 'usr_1',
      message: 'Enterprise onboarding verified and committed.',
    });
    const handleComplete = vi.fn();

    render(<ClaimOnboardingCard token="test-token-123" onComplete={handleComplete} />);
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Activate Enterprise/i }));

    await waitFor(() => {
      expect(screen.getByText(/Enterprise Activated Successfully/i)).toBeInTheDocument();
    });
    expect(enterpriseApi.verifyEnterpriseMutation).toHaveBeenCalledWith('test-token-123');

    fireEvent.click(screen.getByRole('button', { name: /Proceed to Sign In/i }));
    expect(handleComplete).toHaveBeenCalledTimes(1);
  });

  it('displays error message when verification fails', async () => {
    vi.mocked(enterpriseApi.verifyEnterpriseMutation).mockRejectedValueOnce(
      new Error('INVALID_OR_EXPIRED_VERIFICATION_TOKEN')
    );

    render(<ClaimOnboardingCard token="expired-token" onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Activate Enterprise/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/INVALID_OR_EXPIRED_VERIFICATION_TOKEN/i);
    });
  });

  it('displays detail message if error object contains detail property', async () => {
    vi.mocked(enterpriseApi.verifyEnterpriseMutation).mockRejectedValueOnce({
      detail: 'VERIFICATION_TOKEN_EXPIRED',
    });

    render(<ClaimOnboardingCard token="expired-token" onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Activate Enterprise/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/VERIFICATION_TOKEN_EXPIRED/i);
    });
  });

  it('displays fallback message if error object has neither detail nor message', async () => {
    vi.mocked(enterpriseApi.verifyEnterpriseMutation).mockRejectedValueOnce({});

    render(<ClaimOnboardingCard token="expired-token" onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Activate Enterprise/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Verification token is invalid or has expired\./i);
    });
  });
});
