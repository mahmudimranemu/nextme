import type { ExpoConfig } from 'expo/config';

// Shapeward (final name, Imran 16 Dec 2026). Package/bundle ID
// com.shapeward.app — cannot change after first Play Store upload.
const variant = process.env.APP_VARIANT ?? 'dev';

const config: ExpoConfig = {
  name: variant === 'prod' ? 'Shapeward' : 'Shapeward (dev)',
  slug: 'shapeward',
  scheme: 'shapeward',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  // Placeholder brand assets (apps/mobile/assets/brand/README.md) — swap
  // files in place when final logo files arrive.
  icon: './assets/brand/icon.png',
  // Native splash: assets/brand/splash.png is ready; wiring it needs the
  // expo-splash-screen plugin (SDK 58 removed the top-level `splash` key).
  // Add that dependency + plugin before first EAS build. The in-app A1
  // splash screen covers Expo Go testing meanwhile.
  web: { favicon: './assets/brand/favicon.png' },
  plugins: [
      'expo-router',
      'expo-font',
      [
        'expo-notifications',
        { icon: './assets/brand/notification-icon.png', color: '#1F6F5C' },
      ],
      [
        'expo-camera',
        {
          cameraPermission:
            'Shapeward uses the camera to estimate calories from food and menu photos. Photos are analysed and deleted, never stored.',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission:
            'Shapeward lets you pick a food or menu photo to estimate calories. Photos are analysed and deleted, never stored.',
        },
      ],
    ],
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/brand/adaptive-icon.png',
      backgroundColor: '#1F6F5C',
    },
    package: variant === 'prod' ? 'com.shapeward.app' : 'com.shapeward.app.dev',
    // Edge-to-edge is always on in current Expo/Android (spec §2); use safe-area insets.
  },
  ios: {
    bundleIdentifier: variant === 'prod' ? 'com.shapeward.app' : 'com.shapeward.app.dev',
    supportsTablet: false,
  },
  extra: {
    // Supabase URL/anon key come from .env (EXPO_PUBLIC_*), never hard-coded.
    // The service-role key must NEVER be in the app.
  },
};

export default config;
