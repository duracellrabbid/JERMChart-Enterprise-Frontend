/**
 * Shared Document Lifecycle Status Badge for Trust Vault and Reference Library tables.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React from 'react';
import type { DocumentStatus } from '../../types/docstore';

const STATUS_BADGE_STYLES: Record<DocumentStatus, string> = {
  ACTIVE:
    'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50',
  SUPERSEDED:
    'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50',
  DELETED:
    'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700/50',
};

export interface DocumentStatusBadgeProps {
  status: DocumentStatus;
}

export const DocumentStatusBadge: React.FC<DocumentStatusBadgeProps> = ({ status }) => (
  <span
    className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm border ${STATUS_BADGE_STYLES[status]}`}
  >
    {status}
  </span>
);
