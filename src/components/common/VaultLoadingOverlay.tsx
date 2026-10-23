/**
 * Accessible Fiduciary Vault Loading Overlay.
 * Displays during structure decryption and async canvas hydration.
 * Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React from 'react';
import { Shield } from 'lucide-react';

export interface VaultLoadingOverlayProps {
  chartTitle?: string;
  subtitle?: string;
}

export const VaultLoadingOverlay: React.FC<VaultLoadingOverlayProps> = ({
  chartTitle,
  subtitle = 'Decrypting structure chart & verifying cryptographic signatures...',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090e]/80 backdrop-blur-xs p-4"
    >
      <div className="bg-[#0c1017] border border-[#1e2638] rounded-sm p-6 shadow-2xl max-w-sm w-full text-center">
        <div className="relative w-12 h-12 mx-auto mb-4 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-amber-500/20" />
          <div className="absolute inset-0 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
          <Shield className="w-5 h-5 text-amber-500" />
        </div>

        <h3 className="font-chancery text-base font-bold text-slate-100">
          Accessing Fiduciary Vault
        </h3>
        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
          {subtitle}
        </p>

        {chartTitle && (
          <div className="mt-4 px-2.5 py-1 text-xs font-mono text-amber-300 bg-amber-950/40 border border-amber-800/40 rounded-sm truncate">
            {chartTitle}
          </div>
        )}
      </div>
    </div>
  );
};
