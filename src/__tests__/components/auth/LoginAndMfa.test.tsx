import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LoginPage } from '../../../components/auth/LoginPage';
import { MfaChallengePage } from '../../../components/auth/MfaChallengePage';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import * as enterpriseApi from '../../../services/enterpriseApi';

vi.mock('../../../services/enterpriseApi');

describe('Auth UI Components (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEnterpriseStore.getState().reset();
  });

  describe('LoginPage', () => {
    it('renders initial enterprise login form with corporate styling and fields', () => {
      render(<LoginPage />);

      expect(screen.getByText(/JERMChart Enterprise/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Enterprise Email/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Send Sign-In Link/i })).toBeInTheDocument();
    });

    it('displays validation error and clears it upon subsequent user typing', async () => {
      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/Enterprise Email/i);
      const submitButton = screen.getByRole('button', { name: /Send Sign-In Link/i });

      // Empty submission
      fireEvent.click(submitButton);
      expect(screen.getByText(/Email address cannot be empty/i)).toBeInTheDocument();
      expect(enterpriseApi.requestMagicLink).not.toHaveBeenCalled();

      // Typing clears validation error
      fireEvent.change(emailInput, { target: { value: 'not-an-email' } });
      expect(screen.queryByText(/Email address cannot be empty/i)).not.toBeInTheDocument();

      // Submitting invalid format
      fireEvent.click(submitButton);
      expect(screen.getByText(/Email missing '@' symbol/i)).toBeInTheDocument();
    });

    it('requests magic link and displays generic anti-enumeration confirmation on valid email', async () => {
      vi.mocked(enterpriseApi.requestMagicLink).mockResolvedValueOnce({
        message: 'Link dispatched',
      });

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/Enterprise Email/i);
      fireEvent.change(emailInput, { target: { value: 'fiduciary.officer@trustcompany.com' } });
      fireEvent.click(screen.getByRole('button', { name: /Send Sign-In Link/i }));

      await waitFor(() => {
        expect(enterpriseApi.requestMagicLink).toHaveBeenCalledWith('fiduciary.officer@trustcompany.com');
      });

      expect(
        screen.getByText(/If registered, a secure sign-in link has been sent to your enterprise email/i)
      ).toBeInTheDocument();

      // Can navigate back to request another link
      const backButton = screen.getByRole('button', { name: /Use a different email/i });
      fireEvent.click(backButton);
      expect(screen.getByLabelText(/Enterprise Email/i)).toBeInTheDocument();
    });

    it('displays API error banner and fallback message when requestMagicLink fails', async () => {
      vi.mocked(enterpriseApi.requestMagicLink).mockRejectedValueOnce(
        new Error('Corporate SMTP relay unavailable')
      );

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/Enterprise Email/i);
      fireEvent.change(emailInput, { target: { value: 'user@firm.com' } });
      fireEvent.click(screen.getByRole('button', { name: /Send Sign-In Link/i }));

      await waitFor(() => {
        expect(screen.getByText(/Corporate SMTP relay unavailable/i)).toBeInTheDocument();
      });

      // Test fallback message when rejection has no message property
      vi.mocked(enterpriseApi.requestMagicLink).mockRejectedValueOnce({});
      fireEvent.click(screen.getByRole('button', { name: /Send Sign-In Link/i }));
      await waitFor(() => {
        expect(screen.getByText(/Failed to dispatch magic link/i)).toBeInTheDocument();
      });
    });

    it('renders scanner-safe confirmation screen when token is present and does not auto-exchange', async () => {
      render(<LoginPage initialToken="magic_tok_safe_123" />);

      expect(screen.getByText(/Confirm Enterprise Sign In/i)).toBeInTheDocument();
      expect(screen.getByText(/Secure authentication link received/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Confirm Sign In/i })).toBeInTheDocument();

      // Must NOT automatically call exchange (scanner protection)
      expect(enterpriseApi.exchangeMagicLink).not.toHaveBeenCalled();
    });

    it('reads token from URL query string if initialToken is not explicitly passed', () => {
      window.history.pushState({}, '', '?token=url_token_999');

      try {
        render(<LoginPage />);
        expect(screen.getByRole('button', { name: /Confirm Sign In/i })).toBeInTheDocument();
      } finally {
        window.history.pushState({}, '', '/');
      }
    });

    it('exchanges token on explicit Confirm Sign In click and notifies callback', async () => {
      vi.mocked(enterpriseApi.exchangeMagicLink).mockResolvedValueOnce({
        mfa_enrolled: true,
      });
      const onSuccess = vi.fn();

      render(<LoginPage initialToken="valid_exchange_token" onSuccess={onSuccess} />);

      const confirmButton = screen.getByRole('button', { name: /Confirm Sign In/i });
      fireEvent.click(confirmButton);

      await waitFor(() => {
        expect(enterpriseApi.exchangeMagicLink).toHaveBeenCalledWith('valid_exchange_token');
      });

      expect(useEnterpriseStore.getState().sessionState).toBe('aal1_mfa_required');
      expect(onSuccess).toHaveBeenCalledWith(true);
    });

    it('displays error message and fallback message if token exchange fails', async () => {
      vi.mocked(enterpriseApi.exchangeMagicLink).mockRejectedValueOnce({
        detail: 'EXPIRED_OR_CONSUMED_TOKEN',
      });

      render(<LoginPage initialToken="stale_token" />);

      fireEvent.click(screen.getByRole('button', { name: /Confirm Sign In/i }));

      await waitFor(() => {
        expect(screen.getByText(/EXPIRED_OR_CONSUMED_TOKEN/i)).toBeInTheDocument();
      });

      // Test fallback message when rejection has no detail or message
      vi.mocked(enterpriseApi.exchangeMagicLink).mockRejectedValueOnce({});
      fireEvent.click(screen.getByRole('button', { name: /Confirm Sign In/i }));
      await waitFor(() => {
        expect(screen.getByText(/Token exchange failed/i)).toBeInTheDocument();
      });

      // User has option to return to email login
      const retryLink = screen.getByRole('button', { name: /Return to Login/i });
      fireEvent.click(retryLink);
      expect(screen.getByLabelText(/Enterprise Email/i)).toBeInTheDocument();
    });
  });

  describe('MfaChallengePage', () => {
    it('Mode A: First-time enrollment retrieves setup info and renders instructions & secret', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/JERMChart:user@acme.com?secret=SECRET32BASEKEY',
        secret: 'SECRET32BASEKEY',
        qr_code_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 49 49" class="segno"><path fill="#fff" d="M0 0h49v49h-49z"/><path d="M0 0h1v1H0z"/></svg>',
      });

      // Mock navigator.clipboard
      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: { writeText: writeTextMock },
      });

      render(<MfaChallengePage mfaEnrolled={false} />);

      await waitFor(() => {
        expect(enterpriseApi.setupTotp).toHaveBeenCalled();
      });

      expect(screen.getByText(/Two-Factor Enrollment/i)).toBeInTheDocument();
      expect(screen.getByText('SECRET32BASEKEY')).toBeInTheDocument();
      expect(screen.getByRole('img', { name: /TOTP Authenticator QR Code/i })).toBeInTheDocument();
      expect(screen.getByText(/Scan with your Authenticator App/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/6-Digit Security Code/i)).toBeInTheDocument();

      // Test Copy Key button
      const copyBtn = screen.getByRole('button', { name: /Copy Key/i });
      fireEvent.click(copyBtn);
      expect(writeTextMock).toHaveBeenCalledWith('SECRET32BASEKEY');
      expect(screen.getByRole('button', { name: /Copied/i })).toBeInTheDocument();
    });

    it('Mode A: First-time enrollment renders cleanly when qr_code_svg is omitted', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/JERMChart:user@acme.com?secret=SECRET32BASEKEY',
        secret: 'SECRET32BASEKEY',
      });

      render(<MfaChallengePage mfaEnrolled={false} />);

      await waitFor(() => {
        expect(enterpriseApi.setupTotp).toHaveBeenCalled();
      });

      expect(screen.queryByRole('img', { name: /TOTP Authenticator QR Code/i })).not.toBeInTheDocument();
      expect(screen.getByText('SECRET32BASEKEY')).toBeInTheDocument();
    });

    it('Mode A: Displays error if setupTotp fails, including fallback message', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockRejectedValueOnce(
        new Error('Failed to generate MFA factor')
      );

      const { unmount } = render(<MfaChallengePage mfaEnrolled={false} />);

      await waitFor(() => {
        expect(screen.getByText(/Failed to generate MFA factor/i)).toBeInTheDocument();
      });
      unmount();

      // Test fallback when rejection has no message
      vi.mocked(enterpriseApi.setupTotp).mockRejectedValueOnce({});
      render(<MfaChallengePage mfaEnrolled={false} />);
      await waitFor(() => {
        expect(screen.getByText(/Failed to initialize TOTP setup/i)).toBeInTheDocument();
      });
    });

    it('Mode A: Handles component unmount safely before setupTotp resolves', async () => {
      let resolveSetup: (val: any) => void;
      const setupPromise = new Promise((resolve) => {
        resolveSetup = resolve;
      });
      vi.mocked(enterpriseApi.setupTotp).mockReturnValueOnce(setupPromise as any);

      const { unmount } = render(<MfaChallengePage mfaEnrolled={false} />);
      unmount();
      resolveSetup!({ provisioning_uri: 'uri', secret: 'sec' });
    });

    it('Mode A: Handles component unmount safely before setupTotp rejects', async () => {
      let rejectSetup: (err: any) => void;
      const setupPromise = new Promise((_, reject) => {
        rejectSetup = reject;
      });
      vi.mocked(enterpriseApi.setupTotp).mockReturnValueOnce(setupPromise as any);

      const { unmount } = render(<MfaChallengePage mfaEnrolled={false} />);
      unmount();
      rejectSetup!(new Error('Aborted'));
    });

    it('Mode A: Validates 6-digit code format and rejects non-6-digit input, then clears on typing', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/...',
        secret: 'SECRETKEY',
      });

      render(<MfaChallengePage mfaEnrolled={false} />);

      await waitFor(() => {
        expect(screen.getByLabelText(/6-Digit Security Code/i)).toBeInTheDocument();
      });

      const input = screen.getByLabelText(/6-Digit Security Code/i);
      const submit = screen.getByRole('button', { name: /Verify & Complete Enrollment/i });

      // Non-6-digit input
      fireEvent.change(input, { target: { value: '123' } });
      fireEvent.click(submit);

      expect(screen.getByText(/Code must be exactly 6 digits/i)).toBeInTheDocument();
      expect(enterpriseApi.verifyTotp).not.toHaveBeenCalled();

      // Non-numeric input
      fireEvent.change(input, { target: { value: 'abcdef' } });
      expect(screen.queryByText(/Code must be exactly 6 digits/i)).not.toBeInTheDocument();
      fireEvent.click(submit);
      expect(screen.getByText(/Code must be exactly 6 digits/i)).toBeInTheDocument();
    });

    it('Mode A: On successful verification, reveals backup codes and requires acknowledgment before proceeding', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/...',
        secret: 'SECRETKEY',
      });
      vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({
        backup_codes: ['AAAA-BBBB-CCCC', 'DDDD-EEEE-FFFF', 'GGGG-HHHH-IIII'],
      });
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce({
        id: 'usr_1',
        email: 'user@acme.com',
        role: 'user',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_1',
        organization_name: 'Acme',
        email_domain: 'acme.com',
      });

      const onAuthenticated = vi.fn();
      render(<MfaChallengePage mfaEnrolled={false} onAuthenticated={onAuthenticated} />);

      await waitFor(() => {
        expect(screen.getByLabelText(/6-Digit Security Code/i)).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/6-Digit Security Code/i), {
        target: { value: '654321' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify & Complete Enrollment/i }));

      await waitFor(() => {
        expect(enterpriseApi.verifyTotp).toHaveBeenCalledWith('654321');
      });

      // Backup codes modal / card is prominently revealed
      expect(screen.getByText(/Save Your Emergency Backup Codes/i)).toBeInTheDocument();
      expect(screen.getByText('AAAA-BBBB-CCCC')).toBeInTheDocument();
      expect(screen.getByText('DDDD-EEEE-FFFF')).toBeInTheDocument();
      expect(screen.getByText('GGGG-HHHH-IIII')).toBeInTheDocument();

      // Not authenticated yet until acknowledged!
      expect(onAuthenticated).not.toHaveBeenCalled();

      // Click acknowledgment
      const ackButton = screen.getByRole('button', { name: /I Have Saved These Codes/i });
      fireEvent.click(ackButton);

      expect(onAuthenticated).toHaveBeenCalledTimes(1);
    });

    it('Mode A: Completes authentication immediately if verifyTotp returns no backup_codes', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/...',
        secret: 'SECRETKEY',
      });
      vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({
        backup_codes: [],
      });
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce({
        id: 'usr_1',
        email: 'user@acme.com',
        role: 'user',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_1',
        organization_name: 'Acme',
        email_domain: 'acme.com',
      });

      const onAuthenticated = vi.fn();
      render(<MfaChallengePage mfaEnrolled={false} onAuthenticated={onAuthenticated} />);

      await waitFor(() => {
        expect(screen.getByLabelText(/6-Digit Security Code/i)).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/6-Digit Security Code/i), {
        target: { value: '654321' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify & Complete Enrollment/i }));

      await waitFor(() => {
        expect(onAuthenticated).toHaveBeenCalledTimes(1);
      });
    });

    it('Mode A: Displays error message and fallback when enrollment verifyTotp fails', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/...',
        secret: 'SECRETKEY',
      });
      vi.mocked(enterpriseApi.verifyTotp).mockRejectedValueOnce({
        detail: 'CODE_EXPIRED',
      });

      render(<MfaChallengePage mfaEnrolled={false} />);

      await waitFor(() => {
        expect(screen.getByLabelText(/6-Digit Security Code/i)).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/6-Digit Security Code/i), {
        target: { value: '654321' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify & Complete Enrollment/i }));

      await waitFor(() => {
        expect(screen.getByText(/CODE_EXPIRED/i)).toBeInTheDocument();
      });

      // Fallback message test
      vi.mocked(enterpriseApi.verifyTotp).mockRejectedValueOnce({});
      fireEvent.click(screen.getByRole('button', { name: /Verify & Complete Enrollment/i }));
      await waitFor(() => {
        expect(screen.getByText(/Verification failed/i)).toBeInTheDocument();
      });
    });

    it('Mode B: Returning user enters 6-digit TOTP code and upgrades to AAL2', async () => {
      vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({});
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce({
        id: 'usr_returning',
        email: 'returning@firm.com',
        role: 'admin',
        is_primary_admin: true,
        status: 'active',
        organization_id: 'org_1',
        organization_name: 'Firm',
        email_domain: 'firm.com',
      });

      const onAuthenticated = vi.fn();
      render(<MfaChallengePage mfaEnrolled={true} onAuthenticated={onAuthenticated} />);

      expect(screen.getByText(/Two-Factor Authentication/i)).toBeInTheDocument();
      const input = screen.getByLabelText(/Authenticator Code/i);
      fireEvent.change(input, { target: { value: '112233' } });

      fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }));

      await waitFor(() => {
        expect(enterpriseApi.verifyTotp).toHaveBeenCalledWith('112233');
      });

      expect(useEnterpriseStore.getState().sessionState).toBe('aal2_authenticated');
      expect(onAuthenticated).toHaveBeenCalledTimes(1);
    });

    it('Mode B: Allows toggling between Authenticator App and Single-Use Backup Code and clears errors on change', async () => {
      vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({});
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce({
        id: 'usr_2',
        email: 'backup@firm.com',
        role: 'user',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_1',
        organization_name: 'Firm',
        email_domain: 'firm.com',
      });

      render(<MfaChallengePage mfaEnrolled={true} />);

      // Invalid TOTP code length rejection
      const input = screen.getByLabelText(/Authenticator Code/i);
      fireEvent.change(input, { target: { value: '12' } });
      fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }));
      expect(screen.getByText(/Code must be exactly 6 digits/i)).toBeInTheDocument();

      // Typing clears validation error
      fireEvent.change(input, { target: { value: '123' } });
      expect(screen.queryByText(/Code must be exactly 6 digits/i)).not.toBeInTheDocument();

      // Switch to backup code mode
      const toggleToBackup = screen.getByRole('button', { name: /Use a single-use backup code/i });
      fireEvent.click(toggleToBackup);

      expect(screen.getByLabelText(/Emergency Backup Code/i)).toBeInTheDocument();

      // Empty submission in backup code mode
      fireEvent.click(screen.getByRole('button', { name: /Verify Backup Code/i }));
      expect(screen.getByText(/Please enter a backup code/i)).toBeInTheDocument();

      // Typing clears error
      const backupInput = screen.getByLabelText(/Emergency Backup Code/i);
      fireEvent.change(backupInput, { target: { value: '1111-2222-3333' } });
      expect(screen.queryByText(/Please enter a backup code/i)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Verify Backup Code/i }));

      await waitFor(() => {
        expect(enterpriseApi.verifyTotp).toHaveBeenCalledWith('1111-2222-3333');
      });

      // Switch back to authenticator
      const toggleToTotp = screen.getByRole('button', { name: /Use authenticator app/i });
      fireEvent.click(toggleToTotp);
      expect(screen.getByLabelText(/Authenticator Code/i)).toBeInTheDocument();
    });

    it('Mode B: Displays verification error message and fallback when returning verifyTotp fails', async () => {
      vi.mocked(enterpriseApi.verifyTotp).mockRejectedValueOnce({
        detail: 'INVALID_TOTP_CODE',
      });

      render(<MfaChallengePage mfaEnrolled={true} />);

      fireEvent.change(screen.getByLabelText(/Authenticator Code/i), {
        target: { value: '000000' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }));

      await waitFor(() => {
        expect(screen.getByText(/INVALID_TOTP_CODE/i)).toBeInTheDocument();
      });

      // Fallback message test
      vi.mocked(enterpriseApi.verifyTotp).mockRejectedValueOnce({});
      fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }));
      await waitFor(() => {
        expect(screen.getByText(/Verification failed/i)).toBeInTheDocument();
      });
    });

    it('allows user to sign out and return to login', async () => {
      vi.mocked(enterpriseApi.logout).mockResolvedValueOnce();
      const onSignOut = vi.fn();

      render(<MfaChallengePage mfaEnrolled={true} onSignOut={onSignOut} />);

      const signOutBtn = screen.getByRole('button', { name: /Sign Out \/ Return to Login/i });
      fireEvent.click(signOutBtn);

      await waitFor(() => {
        expect(enterpriseApi.logout).toHaveBeenCalled();
      });

      expect(useEnterpriseStore.getState().sessionState).toBe('unauthenticated');
      expect(onSignOut).toHaveBeenCalledTimes(1);
    });

    it('Mode C: Submits MFA recovery request, displays pending escalated/standard status, and handles errors', async () => {
      vi.mocked(enterpriseApi.getMfaRecoveryStatus).mockResolvedValueOnce({ pending_request: null });
      vi.mocked(enterpriseApi.requestMfaRecovery)
        .mockRejectedValueOnce({ detail: 'RATE_LIMITED' })
        .mockResolvedValueOnce({
          request_id: 'req_1',
          status: 'pending',
          escalated_to_super_admin: false,
          reason: 'Lost phone',
          requested_at: '2026-11-23T12:00:00Z',
          expires_at: '2026-11-26T12:00:00Z',
        });

      render(<MfaChallengePage mfaEnrolled={true} />);
      fireEvent.click(screen.getByRole('button', { name: /Lost both your authenticator and backup codes\?/i }));

      await waitFor(() => {
        expect(screen.getByLabelText(/Note for Administrator/i)).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/Note for Administrator/i), {
        target: { value: 'Lost phone' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Request MFA Recovery/i }));
      await waitFor(() => expect(screen.getByText('RATE_LIMITED')).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Request MFA Recovery/i }));
      await waitFor(() => {
        expect(screen.getByText(/Your organization’s administrators have been notified/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Back to verification/i }));
      expect(screen.getByLabelText(/Authenticator Code/i)).toBeInTheDocument();
    });

    it('Mode C: Displays escalated Platform Support guidance when sole admin has pending request', async () => {
      vi.mocked(enterpriseApi.getMfaRecoveryStatus).mockResolvedValueOnce({
        pending_request: {
          request_id: 'req_2',
          status: 'pending',
          escalated_to_super_admin: true,
          reason: null,
          requested_at: '2026-11-23T12:00:00Z',
          expires_at: '2026-11-26T12:00:00Z',
        },
      });

      render(<MfaChallengePage mfaEnrolled={true} />);
      fireEvent.click(screen.getByRole('button', { name: /Lost both your authenticator and backup codes\?/i }));

      await waitFor(() => {
        expect(screen.getByText(/Please contact Platform Support to verify your corporate identity/i)).toBeInTheDocument();
      });
    });

    it('Mode C: Handles status fetch rejection, empty error fallback, and unmount cleanly', async () => {
      vi.mocked(enterpriseApi.getMfaRecoveryStatus).mockRejectedValueOnce(new Error('Status fail'));
      vi.mocked(enterpriseApi.requestMfaRecovery).mockRejectedValueOnce({});

      const { unmount: unmountFirst } = render(<MfaChallengePage mfaEnrolled={true} />);
      fireEvent.click(screen.getByRole('button', { name: /Lost both your authenticator and backup codes\?/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Request MFA Recovery/i })).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: /Request MFA Recovery/i }));
      await waitFor(() => {
        expect(screen.getByText('Failed to submit recovery request')).toBeInTheDocument();
      });
      unmountFirst();

      // Unmount before status resolves
      let resolveStatus: (val: any) => void;
      vi.mocked(enterpriseApi.getMfaRecoveryStatus).mockReturnValueOnce(
        new Promise((r) => {
          resolveStatus = r;
        })
      );
      const { unmount } = render(<MfaChallengePage mfaEnrolled={true} />);
      fireEvent.click(screen.getByRole('button', { name: /Lost both your authenticator and backup codes\?/i }));
      unmount();
      resolveStatus!({ pending_request: null });
    });
  });
});
