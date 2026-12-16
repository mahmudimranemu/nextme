import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

// Persisted-store storage with one-time migration from the pre-rename
// (NextMe-era) AsyncStorage keys, so existing test installs keep their
// onboarding draft / Today cache after the Shapeward rename. On first
// read of a new key, fall back to the legacy key, copy it forward and
// remove the legacy entry.
const LEGACY_KEYS: Record<string, string> = {
  'shapeward-onboarding-draft': 'nextme-onboarding-draft',
  'shapeward-today-v1': 'nextme-today-v1',
};

export const migratingStorage: StateStorage = {
  getItem: async (name) => {
    const current = await AsyncStorage.getItem(name);
    if (current !== null) return current;
    const legacyKey = LEGACY_KEYS[name];
    if (!legacyKey) return null;
    const legacy = await AsyncStorage.getItem(legacyKey);
    if (legacy !== null) {
      await AsyncStorage.setItem(name, legacy);
      await AsyncStorage.removeItem(legacyKey);
    }
    return legacy;
  },
  setItem: (name, value) => AsyncStorage.setItem(name, value),
  removeItem: (name) => AsyncStorage.removeItem(name),
};
