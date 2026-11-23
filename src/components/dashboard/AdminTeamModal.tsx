/**
 * Modal dialog for administrators to view the organization user roster,
 * enforce the maximum 3 Admins policy, invite users, and suspend/reactivate accounts.
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (ReDoS-free).
 */

import React, { useState, useEffect, useCallback } from 'react';
import { X, Users, UserPlus, AlertCircle, ShieldAlert } from 'lucide-react';
import type { AdminMfaRecoveryQueueItem, EnterpriseUser } from '../../types/enterprise';
import * as enterpriseApi from '../../services/enterpriseApi';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { validateCorporateEmail } from '../../utils/domainValidation';
import { useAccessibleModal } from '../common/useAccessibleModal';
import {
  AdminMfaRecoveryQueue,
  AdminMfaResetConfirmPanel,
  type ResetMfaTarget,
} from './AdminMfaRecoverySection';

export interface AdminTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface InviteUserFormProps {
  corporateDomain: string;
  adminCount: number;
  onInvite: (email: string, role: 'admin' | 'user') => Promise<void>;
}

const InviteUserForm: React.FC<InviteUserFormProps> = ({
  corporateDomain,
  adminCount,
  onInvite,
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isAdminCapReached = adminCount >= 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSuccessMessage(null);

    const validation = validateCorporateEmail(email, corporateDomain);
    if (!validation.isValid) {
      setValidationError(validation.error!);
      return;
    }

    if (role === 'admin' && isAdminCapReached) {
      setValidationError('Maximum 3 Admins reached. Demote an admin before adding another.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onInvite(validation.normalizedEmail, role);
      setEmail('');
      setRole('user');
      setSuccessMessage(`Invitation successfully dispatched to ${validation.normalizedEmail}`);
    } catch {
      // Error handled by store
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-surface-bg p-4 rounded-sm border border-border-subtle mb-6">
      <h3 className="text-xs uppercase font-semibold text-text-muted tracking-wider flex items-center gap-1.5 mb-3">
        <UserPlus className="w-4 h-4 text-accent-primary" />
        Invite Enterprise Member
      </h3>

      {validationError && (
        <div className="flex items-center gap-2 text-rose-800 dark:text-rose-400 text-xs bg-rose-50 dark:bg-rose-950/40 p-2 rounded-sm mb-3 border border-rose-300 dark:border-rose-800/50">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {successMessage && (
        <div className="text-emerald-800 dark:text-emerald-400 text-xs bg-emerald-50 dark:bg-emerald-950/40 p-2 rounded-sm mb-3 border border-emerald-300 dark:border-emerald-800/50">
          {successMessage}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label htmlFor="invite-email" className="block text-xs text-text-muted mb-1">
            Enterprise Email
          </label>
          <input
            id="invite-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setValidationError(null);
            }}
            placeholder={`colleague@${corporateDomain}`}
            className="w-full text-xs px-3 py-2 bg-surface-panel border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
          />
        </div>

        <div className="w-full sm:w-44">
          <label htmlFor="invite-role" className="block text-xs text-text-muted mb-1">
            Assigned Role
          </label>
          <select
            id="invite-role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'user')}
            className="w-full text-xs px-3 py-2 bg-surface-panel border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
          >
            <option value="user">User</option>
            <option value="admin" disabled={isAdminCapReached}>
              Admin {isAdminCapReached ? '(Max Reached)' : ''}
            </option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto px-4 py-2 bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg font-semibold text-xs rounded-sm transition disabled:opacity-50 cursor-pointer border border-accent-primary"
          >
            {isSubmitting ? 'Sending...' : 'Send Invite'}
          </button>
        </div>
      </div>

      {isAdminCapReached && (
        <p className="text-[11px] text-amber-800 dark:text-amber-400 mt-2 flex items-center gap-1 font-medium">
          <ShieldAlert className="w-3.5 h-3.5" />
          Maximum 3 Admins reached. Organization already has 3 active administrators.
        </p>
      )}
    </form>
  );
};

interface UserRosterRowProps {
  user: EnterpriseUser;
  currentUserId: string;
  isAdminCapReached: boolean;
  onUpdateUser: (userId: string, data: { status?: 'active' | 'suspended'; role?: 'admin' | 'user' }) => void;
  onRequestMfaReset: (target: ResetMfaTarget) => void;
}

function getStatusButtonClass(isPrimary: boolean, isSuspended: boolean): string {
  if (isPrimary) {
    return 'border-border-subtle text-text-dim cursor-not-allowed opacity-50';
  }
  if (isSuspended) {
    return 'border-emerald-300 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-600/50 dark:text-emerald-300 dark:hover:bg-emerald-950/40';
  }
  return 'border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40';
}

const UserRosterRow: React.FC<UserRosterRowProps> = ({
  user,
  currentUserId,
  isAdminCapReached,
  onUpdateUser,
  onRequestMfaReset,
}) => {
  const isPrimary = user.is_primary_admin;
  const isSuspended = user.status === 'suspended';
  const isSelf = user.id === currentUserId;

  const roleBadge = () => {
    if (isPrimary) {
      return (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-sm bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60 inline-flex items-center gap-1.5">
          <span>Admin #0</span>
          <span className="text-[10px] pl-1.5 border-l border-amber-300 dark:border-amber-700/60 text-amber-700 dark:text-amber-400/80 font-normal">Primary Custodian</span>
        </span>
      );
    }
    if (user.role === 'admin') {
      return (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-sm bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60">
          Admin
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 text-xs font-medium rounded-sm bg-surface-card text-text-muted border border-border-subtle">
        User
      </span>
    );
  };

  const handleToggleStatus = () => {
    onUpdateUser(user.id, { status: isSuspended ? 'active' : 'suspended' });
  };

  const handleToggleRole = () => {
    onUpdateUser(user.id, { role: user.role === 'admin' ? 'user' : 'admin' });
  };

  return (
    <tr className="border-b border-border-subtle hover:bg-surface-hover transition">
      <td className="px-4 py-3">
        <div className="font-medium text-sm text-text-primary">{user.email}</div>
      </td>
      <td className="px-4 py-3">{roleBadge()}</td>
      <td className="px-4 py-3">
        <span
          className={`text-xs px-2 py-0.5 rounded-sm font-medium ${
            isSuspended
              ? 'bg-rose-50 text-rose-800 border border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
          }`}
        >
          {isSuspended ? 'Suspended' : 'Active'}
        </span>
      </td>
      <td className="px-4 py-3 text-right space-x-2">
        {!isPrimary && (
          <button
            type="button"
            onClick={handleToggleRole}
            disabled={user.role === 'user' && isAdminCapReached}
            title={user.role === 'user' && isAdminCapReached ? 'Maximum 3 Admins reached' : undefined}
            className={`text-xs px-2.5 py-1 rounded-sm border transition cursor-pointer ${
              user.role === 'admin'
                ? 'border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-600/50 dark:text-amber-300 dark:hover:bg-amber-950/40'
                : 'border-border-subtle text-text-muted hover:text-text-primary hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
          >
            {user.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
          </button>
        )}

        {!isSelf && !isSuspended && (
          <button
            type="button"
            onClick={() => onRequestMfaReset({ userId: user.id, email: user.email })}
            className="text-xs px-2.5 py-1 rounded-sm border border-border-subtle text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
          >
            Reset MFA
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleStatus}
          disabled={isPrimary}
          title={isPrimary ? 'Primary Admin cannot be suspended or demoted' : undefined}
          className={`text-xs px-2.5 py-1 rounded-sm border transition cursor-pointer ${getStatusButtonClass(
            isPrimary,
            isSuspended
          )}`}
        >
          {isSuspended ? 'Reactivate' : 'Suspend'}
        </button>
      </td>
    </tr>
  );
};

export const AdminTeamModal: React.FC<AdminTeamModalProps> = ({ isOpen, onClose }) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
  const currentUser = useEnterpriseStore((state) => state.currentUser);
  const users = useEnterpriseStore((state) => state.users);
  const inviteUser = useEnterpriseStore((state) => state.inviteUser);
  const updateUser = useEnterpriseStore((state) => state.updateUser);

  const [recoveryRequests, setRecoveryRequests] = useState<AdminMfaRecoveryQueueItem[]>([]);
  const [resetTarget, setResetTarget] = useState<ResetMfaTarget | null>(null);
  const [mfaNotice, setMfaNotice] = useState<string | null>(null);

  const loadRecoveryRequests = useCallback(async () => {
    try {
      const items = await enterpriseApi.listMfaRecoveryRequests();
      setRecoveryRequests(Array.isArray(items) ? items : []);
    } catch {
      setRecoveryRequests([]);
    }
  }, []);

  useEffect(() => {
    if (isOpen && currentUser?.role === 'admin') {
      setResetTarget(null);
      setMfaNotice(null);
      void loadRecoveryRequests();
    }
  }, [isOpen, currentUser?.role, loadRecoveryRequests]);

  if (!isOpen || currentUser?.role !== 'admin') {
    return null;
  }

  const adminCount = users.filter((u) => u.role === 'admin' && u.status !== 'suspended').length;
  const corporateDomain = currentUser.email_domain;
  const isAdminCapReached = adminCount >= 3;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-team-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-accent-primary" />
            <div>
              <h2 id="admin-team-title" className="font-chancery text-base font-semibold text-text-primary">
                Enterprise Team & Administrators
              </h2>
              <p className="text-xs text-text-muted">
                Manage organization user accounts and enforce administrator governance
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Prominent Admin Counter */}
            <span
              className={`px-3 py-1 text-xs font-bold rounded-sm border font-tabular ${
                isAdminCapReached
                  ? 'bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-600/60'
                  : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-[#181308] dark:text-amber-400 dark:border-amber-700/60'
              }`}
            >
              {adminCount} / 3 Admins
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {mfaNotice && (
            <div className="mb-4 rounded-sm border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              {mfaNotice}
            </div>
          )}

          <AdminMfaRecoveryQueue
            requests={recoveryRequests}
            onApproveClick={(req) => {
              setMfaNotice(null);
              setResetTarget({ userId: req.user_id, email: req.user_email });
            }}
            onDenyClick={async (requestId) => {
              await enterpriseApi.denyMfaRecoveryRequest(requestId);
              await loadRecoveryRequests();
              setMfaNotice('Recovery request denied.');
            }}
          />

          <AdminMfaResetConfirmPanel
            target={resetTarget}
            onCancel={() => setResetTarget(null)}
            onSuccess={(email) => {
              setResetTarget(null);
              setMfaNotice(`MFA credentials reset for ${email}.`);
              void loadRecoveryRequests();
            }}
          />

          {/* Invite Form */}
          <InviteUserForm
            corporateDomain={corporateDomain}
            adminCount={adminCount}
            onInvite={async (email, role) => {
              await inviteUser(email, role);
            }}
          />

          {/* Roster Table */}
          <div className="border border-border-subtle rounded-sm overflow-hidden bg-surface-bg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-card border-b border-border-subtle text-text-muted text-xs font-semibold uppercase tracking-wider">
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <UserRosterRow
                    key={u.id}
                    user={u}
                    currentUserId={currentUser.id}
                    isAdminCapReached={isAdminCapReached}
                    onUpdateUser={(userId, data) => updateUser(userId, data)}
                    onRequestMfaReset={(target) => {
                      setMfaNotice(null);
                      setResetTarget(target);
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-border-subtle bg-surface-panel">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-surface-hover rounded-sm transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
