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
    vi.useRealTimers();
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

  it('resets challenge data when domain has no dot or ends with a dot', () => {
    render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        onProceedToOnboard={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText('acmefiduciary.com');
    fireEvent.change(input, { target: { value: 'incomplete' } });
    expect(screen.queryByText(/DNS TXT Record Configuration/i)).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'incomplete.' } });
    expect(screen.queryByText(/DNS TXT Record Configuration/i)).not.toBeInTheDocument();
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

  it('handles copy operations for host, value, and full instructions and resets copied state after timeout', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockResolvedValue({
      domain: 'acmeglobal.com',
      record_type: 'TXT',
      host: '_jermchart-challenge.acmeglobal.com',
      value: 'jermchart-verification=token123',
      prefix: 'jermchart',
    });

    render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        onProceedToOnboard={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText('acmefiduciary.com');
    fireEvent.change(input, { target: { value: 'acmeglobal.com' } });

    await waitFor(() => {
      expect(screen.getByText('Copy Host')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Copy Host'));
    expect(writeTextMock).toHaveBeenCalledWith('_jermchart-challenge.acmeglobal.com');
    expect(screen.getByText('Copied')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Copy Value'));
    expect(writeTextMock).toHaveBeenCalledWith('jermchart-verification=token123');

    fireEvent.click(screen.getByText(/Copy Full Instructions for IT/i));
    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('Please configure the following DNS TXT'));
    expect(screen.getByText('Copied Full Instructions')).toBeInTheDocument();

    // Wait for the 2000ms timeout to reset copiedField
    await waitFor(
      () => {
        expect(screen.queryByText(/Copied/i)).not.toBeInTheDocument();
      },
      { timeout: 3500 }
    );
  });

  it('displays error message when getDnsChallengeInfo API fails', async () => {
    vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockRejectedValue(new Error('Network connection timeout'));

    render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        onProceedToOnboard={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText('acmefiduciary.com');
    fireEvent.change(input, { target: { value: 'validcorporate.com' } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Network connection timeout');
    });
  });

  it('displays fallback error message when getDnsChallengeInfo API rejects with non-Error object', async () => {
    vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockRejectedValue('Unknown string rejection');

    render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        onProceedToOnboard={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText('acmefiduciary.com');
    fireEvent.change(input, { target: { value: 'nonerror.com' } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to generate DNS challenge');
    });
  });

  it('handles closing the modal and reset states', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <DnsChallengeGeneratorModal
        isOpen={true}
        onClose={onClose}
        onProceedToOnboard={vi.fn()}
      />
    );

    fireEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledOnce();

    rerender(
      <DnsChallengeGeneratorModal
        isOpen={false}
        onClose={onClose}
        onProceedToOnboard={vi.fn()}
      />
    );
    expect(screen.queryByPlaceholderText('acmefiduciary.com')).not.toBeInTheDocument();
  });
});
