/**
 * Declarative feature flag gate component backed by useFeatureFlagsStore.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import React from 'react';
import type { ReactNode } from 'react';
import { useFeatureFlagsStore } from '../../store/useFeatureFlagsStore';
import type { FeatureKey } from '../../types/features';

export interface FeatureGateProps {
  feature: FeatureKey;
  fallback?: ReactNode;
  children: ReactNode;
}

export const FeatureGate: React.FC<FeatureGateProps> = ({
  feature,
  fallback = null,
  children,
}) => {
  const isEnabled = useFeatureFlagsStore((state) => Boolean(state.flags[feature]));

  if (!isEnabled) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};
