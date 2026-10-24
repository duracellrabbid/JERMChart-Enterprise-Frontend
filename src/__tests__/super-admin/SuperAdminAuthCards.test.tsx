import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { SuperAdminLoginCard } from '../../super-admin/components/auth/SuperAdminLoginCard';
import { SuperAdminVerifyEmailCard } from '../../super-admin/components/auth/SuperAdminVerifyEmailCard';
import { SuperAdminTotpCard } from '../../super-admin/components/auth/SuperAdminTotpCard';

describe('SuperAdmin Auth Cards (3-Tier Sequential MFA)', () => {
  describe('SuperAdminLoginCard (Step 1)', () => {
    it('renders login fields and submits credentials', async () => {
      const handleSubmit = vi.fn().mockResolvedValue(undefined);
      render(
        <SuperAdminLoginCard
          isLoading={false}
          errorMessage={null}
          onSubmit={handleSubmit}
        />
      );

      expect(screen.getByLabelText(/Platform Administrator Email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Platform Administrator Email/i), {
        target: { value: 'admin@jermchart.local' },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), {
        target: { value: 'DevSuperAdminPassword123!' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Authenticate Credentials/i }));

      await waitFor(() => {
        expect(handleSubmit).toHaveBeenCalledWith('admin@jermchart.local', 'DevSuperAdminPassword123!');
      });
    });

    it('displays error alert when errorMessage is provided', () => {
      render(
        <SuperAdminLoginCard
          isLoading={false}
          errorMessage="INVALID_CREDENTIALS"
          onSubmit={vi.fn()}
        />
      );

      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('INVALID_CREDENTIALS');
    });

    it('disables submit button and shows loading state during submission', () => {
      render(
        <SuperAdminLoginCard
          isLoading={true}
          errorMessage={null}
          onSubmit={vi.fn()}
        />
      );

      const button = screen.getByRole('button', { name: /Verifying Credentials\.\.\./i });
      expect(button).toBeDisabled();
    });
  });

  describe('SuperAdminVerifyEmailCard (Step 2)', () => {
    it('renders token input and submits verification token', async () => {
      const handleVerify = vi.fn().mockResolvedValue(undefined);
      const handleBack = vi.fn();

      render(
        <SuperAdminVerifyEmailCard
          isLoading={false}
          errorMessage={null}
          devEmailToken={null}
          onVerify={handleVerify}
          onBack={handleBack}
        />
      );

      expect(screen.getByLabelText(/Email Verification Token/i)).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Email Verification Token/i), {
        target: { value: 'test-email-token-123' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Validate Email Link/i }));

      await waitFor(() => {
        expect(handleVerify).toHaveBeenCalledWith('test-email-token-123');
      });

      fireEvent.click(screen.getByRole('button', { name: /Return to Login/i }));
      expect(handleBack).toHaveBeenCalled();
    });

    it('auto-fills token when devEmailToken is provided', async () => {
      const handleVerify = vi.fn().mockResolvedValue(undefined);

      render(
        <SuperAdminVerifyEmailCard
          isLoading={false}
          errorMessage={null}
          devEmailToken="dev-seed-token-abc"
          onVerify={handleVerify}
          onBack={vi.fn()}
        />
      );

      const input = screen.getByLabelText(/Email Verification Token/i) as HTMLInputElement;
      expect(input.value).toBe('dev-seed-token-abc');

      fireEvent.click(screen.getByRole('button', { name: /Validate Email Link/i }));
      await waitFor(() => {
        expect(handleVerify).toHaveBeenCalledWith('dev-seed-token-abc');
      });
    });

    it('reads token from URL search parameters on mount', () => {
      const originalLocation = window.location;
      delete (window as any).location;
      window.location = { ...originalLocation, search: '?token=url-parsed-token' } as any;

      render(
        <SuperAdminVerifyEmailCard
          isLoading={false}
          errorMessage={null}
          devEmailToken={null}
          onVerify={vi.fn()}
          onBack={vi.fn()}
        />
      );

      const input = screen.getByLabelText(/Email Verification Token/i) as HTMLInputElement;
      expect(input.value).toBe('url-parsed-token');

      window.location = originalLocation;
    });

    it('does not call onVerify when token input is empty or whitespace', async () => {
      const handleVerify = vi.fn();
      render(
        <SuperAdminVerifyEmailCard
          isLoading={false}
          errorMessage={null}
          devEmailToken={null}
          onVerify={handleVerify}
          onBack={vi.fn()}
        />
      );

      fireEvent.change(screen.getByLabelText(/Email Verification Token/i), { target: { value: '   ' } });
      fireEvent.submit(screen.getByRole('button', { name: /Validate Email Link/i }).closest('form')!);

      expect(handleVerify).not.toHaveBeenCalled();
    });

    it('disables submit button and shows loading text when isLoading is true', () => {
      render(
        <SuperAdminVerifyEmailCard
          isLoading={true}
          errorMessage={null}
          devEmailToken={null}
          onVerify={vi.fn()}
          onBack={vi.fn()}
        />
      );

      const button = screen.getByRole('button', { name: /Validating Token\.\.\./i });
      expect(button).toBeDisabled();
    });

    it('displays error message when errorMessage is provided', () => {
      render(
        <SuperAdminVerifyEmailCard
          isLoading={false}
          errorMessage="TOKEN_EXPIRED"
          devEmailToken={null}
          onVerify={vi.fn()}
          onBack={vi.fn()}
        />
      );

      expect(screen.getByRole('alert')).toHaveTextContent('TOKEN_EXPIRED');
    });
  });

  describe('SuperAdminTotpCard (Step 3)', () => {
    it('renders 6-digit TOTP input and submits code', async () => {
      const handleVerify = vi.fn().mockResolvedValue(undefined);
      const handleBack = vi.fn();

      render(
        <SuperAdminTotpCard
          isLoading={false}
          errorMessage={null}
          onVerify={handleVerify}
          onBack={handleBack}
        />
      );

      expect(screen.getByLabelText(/Authenticator 6-Digit TOTP/i)).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Authenticator 6-Digit TOTP/i), {
        target: { value: '123456' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Establish AAL3 Session/i }));

      await waitFor(() => {
        expect(handleVerify).toHaveBeenCalledWith('123456');
      });

      fireEvent.click(screen.getByRole('button', { name: /Back to Email Challenge/i }));
      expect(handleBack).toHaveBeenCalled();
    });

    it('does not submit when code length is less than 6', () => {
      const handleVerify = vi.fn();
      render(
        <SuperAdminTotpCard
          isLoading={false}
          errorMessage={null}
          onVerify={handleVerify}
          onBack={vi.fn()}
        />
      );

      fireEvent.change(screen.getByLabelText(/Authenticator 6-Digit TOTP/i), { target: { value: '123' } });
      fireEvent.submit(screen.getByRole('button', { name: /Establish AAL3 Session/i }).closest('form')!);

      expect(handleVerify).not.toHaveBeenCalled();
    });

    it('displays error message when errorMessage is provided', () => {
      render(
        <SuperAdminTotpCard
          isLoading={false}
          errorMessage="INVALID_TOTP_CODE"
          onVerify={vi.fn()}
          onBack={vi.fn()}
        />
      );

      expect(screen.getByRole('alert')).toHaveTextContent('INVALID_TOTP_CODE');
    });

    it('disables input when loading', () => {
      render(
        <SuperAdminTotpCard
          isLoading={true}
          errorMessage={null}
          onVerify={vi.fn()}
          onBack={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Authenticator 6-Digit TOTP/i)).toBeDisabled();
      expect(screen.getByRole('button', { name: /Verifying TOTP\.\.\./i })).toBeDisabled();
    });
  });
});
