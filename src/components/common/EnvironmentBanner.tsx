/**
 * Persistent environment banner for non-production tiers (Local Testing or Staging).
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { getSystemEnvironment } from '../../services/enterpriseApi';

function getFallbackEnv(): string {
  return import.meta.env.VITE_ENVIRONMENT || import.meta.env.MODE || '';
}

function resolveFallbackLabel(viteEnv: string = ''): string | null {
  const clean = viteEnv.toLowerCase();
  if (clean === 'staging') {
    return 'Staging';
  }
  if (clean === 'production') {
    return null;
  }
  return 'Local Testing';
}

export const EnvironmentBanner: React.FC = () => {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const applyFallback = () => {
      if (isMounted) {
        setLabel(resolveFallbackLabel(getFallbackEnv()));
      }
    };

    const request = getSystemEnvironment();
    if (request && typeof request.then === 'function') {
      request
        .then((data) => {
          if (isMounted) {
            setLabel(data?.label ?? null);
          }
        })
        .catch(applyFallback);
    } else {
      applyFallback();
    }

    return () => {
      isMounted = false;
    };
  }, []);

  if (!label) {
    return null;
  }

  const isStaging = label.toLowerCase() === 'staging';

  return (
    <aside
      role="status"
      aria-label="Environment Notice"
      className={`w-full py-1.5 px-4 text-xs font-bold tracking-wider flex items-center justify-center gap-2 border-b z-50 select-none shadow-md ${
        isStaging
          ? 'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-950/95 dark:text-purple-200 dark:border-purple-500/70'
          : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/95 dark:text-amber-200 dark:border-amber-600/70'
      }`}
    >
      {isStaging ? (
        <ShieldAlert className="w-4 h-4 text-purple-700 dark:text-purple-400 shrink-0" />
      ) : (
        <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
      )}
      <span>{label.toUpperCase()} ENVIRONMENT — Non-Production Instance (Zero Telemetry)</span>
    </aside>
  );
};
