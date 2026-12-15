import type { ExpoConfig } from 'expo/config';

// TODO(Imran decision): Android package name below is a PLACEHOLDER.
// It cannot be changed after first Play Store upload — confirm before release.
const variant = process.env.APP_VARIANT ?? 'dev';

const config: ExpoConfig = {
  name: variant === 'prod' ? 'NextMe' : 'NextMe (dev)',
  slug: 'nextme',
  scheme: 'nextme',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  plugins: [
      'expo-router',
      'expo-font',
      'expo-notifications',
      [
        'expo-camera',
        {
          cameraPermission:
            'NextMe uses the camera to estimate calories from food and menu photos. Photos are analysed and deleted, never stored.',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission:
            'NextMe lets you pick a food or menu photo to estimate calories. Photos are analysed and deleted, never stored.',
        },
      ],
    ],
  android: {
    package: variant === 'prod' ? 'com.nextme.app' : 'com.nextme.app.dev',
    // Edge-to-edge is always on in current Expo/Android (spec §2); use safe-area insets.
  },
  ios: {
    bundleIdentifier: variant === 'prod' ? 'com.nextme.app' : 'com.nextme.app.dev',
    supportsTablet: false,
  },
  extra: {
    // Supabase URL/anon key come from .env (EXPO_PUBLIC_*), never hard-coded.
    // The service-role key must NEVER be in the app.
  },
};

export default config;
