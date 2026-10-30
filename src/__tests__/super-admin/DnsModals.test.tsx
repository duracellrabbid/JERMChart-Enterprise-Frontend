import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DnsPreflightGateModal } from '../../super-admin/components/dashboard/DnsPreflightGateModal';
import { DnsChallengeGeneratorModal } from '../../super-admin/components/dashboard/DnsChallengeGeneratorModal';
import * as superAdminApi from '../../super-admin/services/superAdminApi';

describe('DnsPreflightGateModal', () => {
  it('renders preflight dialog and triggers callbacks on No and Yes buttons', () => {
    const onNo = vi.fn();
    const onYes = vi.fn();
    const onClose = vi.fn();

    render(
      <DnsPreflightGateModal
        isOpen={true}
        onClose={onClose}
        onSelectNo={onNo}
        onSelectYes={onYes}
      />
    );

    expect(screen.getByText(/Enterprise DNS Configuration Check/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /no/i }));
    expect(onNo).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: /yes/i }));
    expect(onYes).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <DnsPreflightGateModal
        isOpen={false}
        onClose={vi.fn()}
        onSelectNo={vi.fn()}
        onSelectYes={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});

describe('DnsChallengeGeneratorModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('warns on public domains and disables challenge generation', () => {
    render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        onProceedToOnboard={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText('acmefiduciary.com');
    fireEvent.change(input, { target: { value: 'gmail.com' } });

    expect(screen.getByText(/Public consumer email domains cannot be registered/i)).toBeInTheDocument();
  });

  it('fetches challenge info and displays host and value for valid corporate domain', async () => {
    vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockResolvedValue({
      domain: 'acmeglobal.com',
      record_type: 'TXT',
      host: '_jermchart-challenge.acmeglobal.com',
      value: 'jermchart-verification=abc12345',
      prefix: 'jermchart',
    });

    const onProceed = vi.fn();
    render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        onProceedToOnboard={onProceed}
      />
    );

    const input = screen.getByPlaceholderText('acmefiduciary.com');
    fireEvent.change(input, { target: { value: 'acmeglobal.com' } });

    await waitFor(() => {
      expect(screen.getByText('_jermchart-challenge.acmeglobal.com')).toBeInTheDocument();
      expect(screen.getByText(/jermchart-verification=abc12345/)).toBeInTheDocument();
    });

    const proceedBtn = screen.getByRole('button', { name: /Proceed to Onboarding/i });
    fireEvent.click(proceedBtn);
    expect(onProceed).toHaveBeenCalledWith('acmeglobal.com');
  });
});
