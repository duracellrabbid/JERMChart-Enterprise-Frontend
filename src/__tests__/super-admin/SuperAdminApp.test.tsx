import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { SuperAdminApp } from '../../super-admin/SuperAdminApp';
import { useSuperAdminStore } from '../../super-admin/store/useSuperAdminStore';
import * as superAdminApi from '../../super-admin/services/superAdminApi';

vi.mock('../../super-admin/services/superAdminApi');

describe('SuperAdminApp Email Token Deep-Link Initialization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSuperAdminStore.getState().reset();
    vi.mocked(superAdminApi.getSuperAdminMe).mockRejectedValue(new Error('401'));
  });

  it('automatically transitions to email_pending stage when token query param is present on mount', async () => {
    window.history.pushState({}, '', '/super-admin/verify-email?token=email_magic_jwt_123');
    try {
      render(<SuperAdminApp />);
      await waitFor(() => {
        expect(screen.getByText(/Email Verification Challenge/i)).toBeInTheDocument();
      });
      const input = screen.getByLabelText(/Email Verification Token/i) as HTMLInputElement;
      expect(input.value).toBe('email_magic_jwt_123');
      expect(window.location.search).toBe('');
    } finally {
      window.history.pushState({}, '', '/super-admin');
    }
  });

  it('keeps non-credentials stage unchanged when token query param is already present', () => {
    useSuperAdminStore.setState({ authStage: 'totp_challenge' });
    window.history.pushState({}, '', '/super-admin/verify-email?token=existing_stage_token');
    try {
      render(<SuperAdminApp />);
      expect(screen.getByLabelText(/Authenticator 6-Digit TOTP/i)).toBeInTheDocument();
    } finally {
      window.history.pushState({}, '', '/super-admin');
    }
  });
});
