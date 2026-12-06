/**
 * Zustand store for server-driven feature flags.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import { create } from 'zustand';
import type { FeatureFlagsMap } from '../types/features';
import { DEFAULT_FEATURE_FLAGS, fetchFeatureFlags } from '../services/featureFlagsApi';

export interface FeatureFlagsState {
  flags: FeatureFlagsMap;
  loaded: boolean;
  loadFeatureFlags: () => Promise<void>;
  resetFeatureFlags: () => void;
}

export const useFeatureFlagsStore = create<FeatureFlagsState>((set) => ({
  flags: { ...DEFAULT_FEATURE_FLAGS },
  loaded: false,

  loadFeatureFlags: async () => {
    try {
      const flags = await fetchFeatureFlags();
      set({ flags, loaded: true });
    } catch {
      set({ flags: { ...DEFAULT_FEATURE_FLAGS }, loaded: true });
    }
  },

  resetFeatureFlags: () => {
    set({ flags: { ...DEFAULT_FEATURE_FLAGS }, loaded: false });
  },
}));
