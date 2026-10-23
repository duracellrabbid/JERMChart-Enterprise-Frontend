/**
 * Modal dialog for administrators to view the organization user roster,
 * enforce the maximum 3 Admins policy, invite users, and suspend/reactivate accounts.
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (ReDoS-free).
 */

import React, { useState } from 'react';
import { X, Users, UserPlus, AlertCircle, ShieldAlert } from 'lucide-react';
import type { EnterpriseUser } from '../../types/enterprise';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { validateCorporateEmail } from '../../utils/domainValidation';
import { useAccessibleModal } from '../common/useAccessibleModal';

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
    <form onSubmit={handleSubmit} className="bg-[#07090e] p-4 rounded-sm border border-[#1e2638] mb-6">
      <h3 className="text-xs uppercase font-semibold text-slate-300 tracking-wider flex items-center gap-1.5 mb-3">
        <UserPlus className="w-4 h-4 text-amber-500" />
        Invite Enterprise Member
      </h3>

      {validationError && (
        <div className="flex items-center gap-2 text-rose-400 text-xs bg-rose-950/40 p-2 rounded-sm mb-3 border border-rose-800/50">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {successMessage && (
        <div className="text-emerald-400 text-xs bg-emerald-950/40 p-2 rounded-sm mb-3 border border-emerald-800/50">
          {successMessage}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label htmlFor="invite-email" className="block text-xs text-slate-400 mb-1">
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
            className="w-full text-xs px-3 py-2 bg-[#0c1017] border border-[#1e2638] rounded-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
          />
        </div>

        <div className="w-full sm:w-44">
          <label htmlFor="invite-role" className="block text-xs text-slate-400 mb-1">
            Assigned Role
          </label>
          <select
            id="invite-role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'user')}
            className="w-full text-xs px-3 py-2 bg-[#0c1017] border border-[#1e2638] rounded-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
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
            className="w-full sm:w-auto px-4 py-2 bg-amber-600 hover:bg-amber-500 text-[#07090e] font-semibold text-xs rounded-sm transition disabled:opacity-50 cursor-pointer border border-amber-500/80"
          >
            {isSubmitting ? 'Sending...' : 'Send Invite'}
          </button>
        </div>
      </div>

      {isAdminCapReached && (
        <p className="text-[11px] text-amber-400 mt-2 flex items-center gap-1 font-medium">
          <ShieldAlert className="w-3.5 h-3.5" />
          Maximum 3 Admins reached. Organization already has 3 active administrators.
        </p>
      )}
    </form>
  );
};

interface UserRosterRowProps {
  user: EnterpriseUser;
  isAdminCapReached: boolean;
  onUpdateUser: (userId: string, data: { status?: 'active' | 'suspended'; role?: 'admin' | 'user' }) => void;
}

function getStatusButtonClass(isPrimary: boolean, isSuspended: boolean): string {
  if (isPrimary) {
    return 'border-slate-800 text-slate-600 cursor-not-allowed opacity-50';
  }
  if (isSuspended) {
    return 'border-emerald-600/50 text-emerald-300 hover:bg-emerald-950/40';
  }
  return 'border-rose-900/60 text-rose-300 hover:bg-rose-950/40';
}

const UserRosterRow: React.FC<UserRosterRowProps> = ({
  user,
  isAdminCapReached,
  onUpdateUser,
}) => {
  const isPrimary = user.is_primary_admin;
  const isSuspended = user.status === 'suspended';

  const roleBadge = () => {
    if (isPrimary) {
      return (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-sm bg-amber-950/60 text-amber-300 border border-amber-700/60 inline-flex items-center gap-1.5">
          <span>Admin #0</span>
          <span className="text-[10px] pl-1.5 border-l border-amber-700/60 text-amber-400/80 font-normal">Primary Custodian</span>
        </span>
      );
    }
    if (user.role === 'admin') {
      return (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-sm bg-amber-950/60 text-amber-300 border border-amber-700/60">
          Admin
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 text-xs font-medium rounded-sm bg-[#101622] text-slate-300 border border-[#1e2638]">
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
    <tr className="border-b border-[#1e2638] hover:bg-[#101622] transition">
      <td className="px-4 py-3">
        <div className="font-medium text-sm text-slate-200">{user.email}</div>
      </td>
      <td className="px-4 py-3">{roleBadge()}</td>
      <td className="px-4 py-3">
        <span
          className={`text-xs px-2 py-0.5 rounded-sm font-medium ${
            isSuspended
              ? 'bg-rose-950/50 text-rose-300 border border-rose-800/60'
              : 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/60'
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
                ? 'border-amber-600/50 text-amber-300 hover:bg-amber-950/40'
                : 'border-[#1e2638] text-slate-300 hover:text-white hover:bg-[#151d2d] disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
          >
            {user.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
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

  if (!isOpen || currentUser?.role !== 'admin') {
    return null;
  }

  const adminCount = users.filter((u) => u.role === 'admin' && u.status !== 'suspended').length;
  const corporateDomain = currentUser.email_domain;
  const isAdminCapReached = adminCount >= 3;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-team-title"
        className="bg-[#0c1017] border border-[#1e2638] rounded-sm shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1e2638]">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-amber-500" />
            <div>
              <h2 id="admin-team-title" className="font-chancery text-base font-semibold text-slate-100">
                Enterprise Team & Administrators
              </h2>
              <p className="text-xs text-slate-400">
                Manage organization user accounts and enforce administrator governance
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Prominent Admin Counter */}
            <span
              className={`px-3 py-1 text-xs font-bold rounded-sm border font-tabular ${
                isAdminCapReached
                  ? 'bg-amber-950/60 text-amber-300 border-amber-600/60'
                  : 'bg-[#181308] text-amber-400 border border-amber-700/60'
              }`}
            >
              {adminCount} / 3 Admins
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#151d2d] transition cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* Invite Form */}
          <InviteUserForm
            corporateDomain={corporateDomain}
            adminCount={adminCount}
            onInvite={async (email, role) => {
              await inviteUser(email, role);
            }}
          />

          {/* Roster Table */}
          <div className="border border-[#1e2638] rounded-sm overflow-hidden bg-[#07090e]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0a0d14] border-b border-[#1e2638] text-slate-400 text-xs font-semibold uppercase tracking-wider">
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
                    isAdminCapReached={isAdminCapReached}
                    onUpdateUser={(userId, data) => updateUser(userId, data)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-[#1e2638] bg-[#0c1017]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-[#151d2d] rounded-sm transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
