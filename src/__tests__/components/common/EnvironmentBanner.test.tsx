import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EnvironmentBanner } from '../../../components/common/EnvironmentBanner';
import * as enterpriseApi from '../../../services/enterpriseApi';

vi.mock('../../../services/enterpriseApi');

describe('EnvironmentBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('renders prominent Local Testing banner when API returns Local Testing', async () => {
    vi.mocked(enterpriseApi.getSystemEnvironment).mockResolvedValueOnce({
      environment: 'local_dev',
      label: 'Local Testing',
    });

    render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(screen.getByRole('status', { name: /Environment Notice/i })).toBeInTheDocument();
    });

    const banner = screen.getByRole('status', { name: /Environment Notice/i });
    expect(banner).toHaveTextContent(/LOCAL TESTING ENVIRONMENT/i);
    expect(banner.className).toContain('bg-amber-950');
  });

  it('renders prominent Staging banner when API returns Staging', async () => {
    vi.mocked(enterpriseApi.getSystemEnvironment).mockResolvedValueOnce({
      environment: 'staging',
      label: 'Staging',
    });

    render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(screen.getByRole('status', { name: /Environment Notice/i })).toBeInTheDocument();
    });

    const banner = screen.getByRole('status', { name: /Environment Notice/i });
    expect(banner).toHaveTextContent(/STAGING ENVIRONMENT/i);
    expect(banner.className).toContain('bg-purple-950');
  });

  it('renders null when API returns null label for production', async () => {
    vi.mocked(enterpriseApi.getSystemEnvironment).mockResolvedValueOnce({
      environment: 'production',
      label: null,
    });

    const { container } = render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(enterpriseApi.getSystemEnvironment).toHaveBeenCalled();
    });

    expect(screen.queryByRole('status', { name: /Environment Notice/i })).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();
  });

  it('falls back to Staging when API fails and VITE_ENVIRONMENT is staging', async () => {
    vi.stubEnv('VITE_ENVIRONMENT', 'staging');
    vi.mocked(enterpriseApi.getSystemEnvironment).mockRejectedValueOnce(new Error('Network error'));

    render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(screen.getByRole('status', { name: /Environment Notice/i })).toBeInTheDocument();
    });

    const banner = screen.getByRole('status', { name: /Environment Notice/i });
    expect(banner).toHaveTextContent(/STAGING ENVIRONMENT/i);
  });

  it('falls back to Local Testing when API fails and environment is non-production dev', async () => {
    vi.stubEnv('VITE_ENVIRONMENT', 'local_dev');
    vi.mocked(enterpriseApi.getSystemEnvironment).mockRejectedValueOnce(new Error('Network error'));

    render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(screen.getByRole('status', { name: /Environment Notice/i })).toBeInTheDocument();
    });

    const banner = screen.getByRole('status', { name: /Environment Notice/i });
    expect(banner).toHaveTextContent(/LOCAL TESTING ENVIRONMENT/i);
  });

  it('falls back to null when API fails and environment is production', async () => {
    vi.stubEnv('VITE_ENVIRONMENT', 'production');
    vi.stubEnv('MODE', 'production');
    vi.mocked(enterpriseApi.getSystemEnvironment).mockRejectedValueOnce(new Error('Network error'));

    const { container } = render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(enterpriseApi.getSystemEnvironment).toHaveBeenCalled();
    });

    expect(screen.queryByRole('status', { name: /Environment Notice/i })).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();
  });

  it('handles component unmount safely while API is pending', async () => {
    let resolveApi: (value: any) => void;
    vi.mocked(enterpriseApi.getSystemEnvironment).mockReturnValue(
      new Promise((resolve) => {
        resolveApi = resolve;
      })
    );

    const { unmount } = render(<EnvironmentBanner />);
    unmount();
    resolveApi!({ environment: 'local_dev', label: 'Local Testing' });
    // Should complete cleanly without unmounted state update warning
  });

  it('handles component unmount safely while API rejection is pending', async () => {
    let rejectApi: (error: any) => void;
    vi.mocked(enterpriseApi.getSystemEnvironment).mockReturnValue(
      new Promise((_, reject) => {
        rejectApi = reject;
      })
    );

    const { unmount } = render(<EnvironmentBanner />);
    unmount();
    rejectApi!(new Error('Network error'));
  });

  it('falls back to Local Testing when VITE_ENVIRONMENT is empty', async () => {
    vi.stubEnv('VITE_ENVIRONMENT', '');
    vi.stubEnv('MODE', '');
    vi.mocked(enterpriseApi.getSystemEnvironment).mockRejectedValueOnce(new Error('Network error'));

    render(<EnvironmentBanner />);

    await waitFor(() => {
      expect(screen.getByRole('status', { name: /Environment Notice/i })).toBeInTheDocument();
    });

    const banner = screen.getByRole('status', { name: /Environment Notice/i });
    expect(banner).toHaveTextContent(/LOCAL TESTING ENVIRONMENT/i);
  });

  it('falls back to local testing when getSystemEnvironment returns undefined or non-promise', () => {
    vi.mocked(enterpriseApi.getSystemEnvironment).mockReturnValueOnce(undefined as any);
    render(<EnvironmentBanner />);
    const banner = screen.getByRole('status', { name: /Environment Notice/i });
    expect(banner).toHaveTextContent(/LOCAL TESTING ENVIRONMENT/i);
  });
});
