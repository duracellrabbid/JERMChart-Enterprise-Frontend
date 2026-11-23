import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AccountSecurityModal } from '../../../components/dashboard/AccountSecurityModal';
import * as enterpriseApi from '../../../services/enterpriseApi';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';

vi.mock('../../../services/enterpriseApi', () => ({
  getMfaStatus: vi.fn(),
  startTotpRotation: vi.fn(),
  confirmTotpRotation: vi.fn(),
  regenerateBackupCodes: vi.fn(),
}));

describe('AccountSecurityModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEnterpriseStore.setState({
      mfaStatus: {
        mfa_enrolled: true,
        backup_codes_remaining: 2,
        backup_codes_total: 3,
        authenticated_via_backup_code: false,
        has_pending_rotation: false,
      },
    });
    vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValue({
      mfa_enrolled: true,
      backup_codes_remaining: 2,
      backup_codes_total: 3,
      authenticated_via_backup_code: false,
      has_pending_rotation: false,
    });
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn() },
    });
  });

  it('renders nothing when closed and handles null mfaStatus', () => {
    const { container } = render(<AccountSecurityModal isOpen={false} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();

    useEnterpriseStore.setState({ mfaStatus: null });
    render(<AccountSecurityModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.getByText(/0 of 3 backup codes remaining/i)).toBeInTheDocument();
  });

  it('completes full 3-step TOTP device rotation and reveals new backup codes', async () => {
    vi.mocked(enterpriseApi.startTotpRotation).mockResolvedValueOnce({
      provisioning_uri: 'otpauth://totp/JERMChart',
      secret: 'NEWSECRETBASE32',
      qr_code_svg: '<svg viewBox="0 0 10 10"></svg>',
      expires_at: '2026-11-23T21:00:00Z',
    });
    vi.mocked(enterpriseApi.confirmTotpRotation).mockResolvedValueOnce({
      backup_codes: ['NEW1-AAAA-1111', 'NEW2-BBBB-2222', 'NEW3-CCCC-3333'],
    });

    const onClose = vi.fn();
    render(<AccountSecurityModal isOpen={true} onClose={onClose} />);

    expect(screen.getByText(/2 of 3 backup codes remaining/i)).toBeInTheDocument();

    // Validation on short TOTP
    fireEvent.change(screen.getByLabelText(/Current 6-Digit Authenticator Code/i), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    expect(screen.getByText(/Current authenticator code must be 6 digits/i)).toBeInTheDocument();

    // Valid TOTP starts rotation
    fireEvent.change(screen.getByLabelText(/Current 6-Digit Authenticator Code/i), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));

    await waitFor(() => {
      expect(screen.getByText('NEWSECRETBASE32')).toBeInTheDocument();
    });

    // Copy secret
    fireEvent.click(screen.getByRole('button', { name: /Copy new setup key/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('NEWSECRETBASE32');

    // Validation on new code
    fireEvent.click(screen.getByRole('button', { name: /Activate New Authenticator/i }));
    expect(screen.getByText(/New authenticator code must be 6 digits/i)).toBeInTheDocument();

    // Confirm with valid 6-digit code
    fireEvent.change(screen.getByLabelText(/New Device 6-Digit Code/i), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Activate New Authenticator/i }));

    await waitFor(() => {
      expect(screen.getByText('NEW1-AAAA-1111')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /I Have Saved These Codes/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('supports starting rotation via backup code and handles API errors', async () => {
    vi.mocked(enterpriseApi.startTotpRotation).mockRejectedValueOnce({ detail: 'INVALID_VERIFICATION_CODE' });

    render(<AccountSecurityModal isOpen={true} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Use an emergency backup code instead/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    expect(screen.getByText(/Please enter a backup code/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Emergency Backup Code/i), {
      target: { value: 'AAAA-BBBB-CCCC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));

    await waitFor(() => {
      expect(screen.getByText('INVALID_VERIFICATION_CODE')).toBeInTheDocument();
    });

    // Toggle back to authenticator mode
    fireEvent.click(screen.getByRole('button', { name: /Use current authenticator app/i }));
    expect(screen.getByLabelText(/Current 6-Digit Authenticator Code/i)).toBeInTheDocument();
  });

  it('handles confirm rotation error and backup code regeneration tab', async () => {
    vi.mocked(enterpriseApi.startTotpRotation).mockResolvedValueOnce({
      provisioning_uri: 'otpauth://totp/JERMChart',
      secret: 'SEC',
      qr_code_svg: '<svg></svg>',
      expires_at: '2026-11-23T21:00:00Z',
    });
    vi.mocked(enterpriseApi.confirmTotpRotation).mockRejectedValueOnce(new Error('Network error'));

    render(<AccountSecurityModal isOpen={true} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/Current 6-Digit Authenticator Code/i), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    await waitFor(() => expect(screen.getByLabelText(/New Device 6-Digit Code/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/New Device 6-Digit Code/i), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Activate New Authenticator/i }));
    await waitFor(() => expect(screen.getByText('Network error')).toBeInTheDocument());

    // Switch to Regenerate Backup Codes tab and back to Set Up New Device
    fireEvent.click(screen.getByRole('button', { name: /Regenerate Backup Codes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Set Up New Device/i }));
    fireEvent.click(screen.getByRole('button', { name: /Regenerate Backup Codes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Regenerate 3 Backup Codes/i }));
    expect(screen.getByText(/Live 6-digit authenticator code is required/i)).toBeInTheDocument();

    vi.mocked(enterpriseApi.regenerateBackupCodes)
      .mockRejectedValueOnce('plain string error')
      .mockRejectedValueOnce({});
    fireEvent.change(screen.getByLabelText(/Live 6-Digit Authenticator Code/i), {
      target: { value: '111222' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Regenerate 3 Backup Codes/i }));
    await waitFor(() => expect(screen.getByText('Failed to regenerate backup codes')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Regenerate 3 Backup Codes/i }));
    await waitFor(() => expect(screen.getByText('Failed to regenerate backup codes')).toBeInTheDocument());

    vi.mocked(enterpriseApi.regenerateBackupCodes).mockResolvedValueOnce({
      backup_codes: ['R111-1111-1111', 'R222-2222-2222', 'R333-3333-3333'],
    });
    fireEvent.click(screen.getByRole('button', { name: /Regenerate 3 Backup Codes/i }));
    await waitFor(() => expect(screen.getByText('R111-1111-1111')).toBeInTheDocument());
  });
});
