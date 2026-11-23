import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SuperAdminSecurityModal } from '../../super-admin/components/dashboard/SuperAdminSecurityModal';
import * as superAdminApi from '../../super-admin/services/superAdminApi';

vi.mock('../../super-admin/services/superAdminApi', () => ({
  startSuperAdminTotpRotation: vi.fn(),
  confirmSuperAdminTotpRotation: vi.fn(),
}));

describe('SuperAdminSecurityModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn() },
    });
  });

  it('renders null when closed', () => {
    const { container } = render(<SuperAdminSecurityModal isOpen={false} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('completes 2-step Super Admin TOTP rotation, handles validation and errors', async () => {
    vi.mocked(superAdminApi.startSuperAdminTotpRotation)
      .mockRejectedValueOnce({ detail: 'INVALID_TOTP_CODE' })
      .mockRejectedValueOnce({})
      .mockRejectedValueOnce('plain')
      .mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/JERMChart',
        secret: 'SASECRETBASE32',
        qr_code_svg: '<svg viewBox="0 0 10 10"></svg>',
        expires_at: '2026-11-23T21:00:00Z',
      });
    vi.mocked(superAdminApi.confirmSuperAdminTotpRotation)
      .mockRejectedValueOnce({ message: 'Confirm err' })
      .mockResolvedValueOnce({ success: true, message: 'Updated' });

    const onClose = vi.fn();
    render(<SuperAdminSecurityModal isOpen={true} onClose={onClose} />);

    // Short code validation
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    expect(screen.getByText(/Current 6-digit TOTP code is required/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Current 6-Digit TOTP/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    await waitFor(() => expect(screen.getByText('INVALID_TOTP_CODE')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    await waitFor(() => expect(screen.getByText('Failed to verify current TOTP code')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    await waitFor(() => expect(screen.getByText('Failed to verify current TOTP code')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Continue to QR Setup/i }));
    await waitFor(() => expect(screen.getByText('SASECRETBASE32')).toBeInTheDocument());

    // Copy setup key
    fireEvent.click(screen.getByRole('button', { name: /Copy Super Admin setup key/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('SASECRETBASE32');

    // Validation on new code
    fireEvent.click(screen.getByRole('button', { name: /Activate New Super Admin TOTP/i }));
    expect(screen.getByText(/New 6-digit TOTP code is required/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/New Device 6-Digit TOTP/i), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: /Activate New Super Admin TOTP/i }));
    await waitFor(() => expect(screen.getByText('Confirm err')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Activate New Super Admin TOTP/i }));
    await waitFor(() => {
      expect(screen.getByText(/Super Admin TOTP device updated/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Done/i }));
    expect(onClose).toHaveBeenCalled();
  });
});
