import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { VaultLoadingOverlay } from '../../../components/common/VaultLoadingOverlay';

describe('VaultLoadingOverlay', () => {
  it('renders with default title and subtitle', () => {
    render(<VaultLoadingOverlay />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('Accessing Fiduciary Vault')).toBeInTheDocument();
    expect(
      screen.getByText('Decrypting structure chart & verifying cryptographic signatures...')
    ).toBeInTheDocument();
  });

  it('renders with custom subtitle and chart title', () => {
    render(
      <VaultLoadingOverlay
        chartTitle="Sterling Family Dynasty Trust"
        subtitle="Initializing cryptographic canvas..."
      />
    );

    expect(screen.getByText('Accessing Fiduciary Vault')).toBeInTheDocument();
    expect(screen.getByText('Initializing cryptographic canvas...')).toBeInTheDocument();
    expect(screen.getByText('Sterling Family Dynasty Trust')).toBeInTheDocument();
  });
});
