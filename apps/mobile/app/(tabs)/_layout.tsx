import { palette } from '../../src/lib/theme';
import { Tabs } from 'expo-router';
import React from 'react';
import { View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../src/features/onboarding/stitch';

const c = palette;

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} size={22} color={color as string} />;
  };
}

// Stitch 5-tab bar: Vision is a raised evergreen circle in the centre.
function VisionIcon() {
  return (
    <View
      style={{
        width: 48,
        height: 48,
        borderRadius: 999,
        backgroundColor: c.evergreen,
        borderWidth: 4,
        borderColor: c.mist,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -20,
        shadowColor: c.ink,
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      }}
    >
      <Icon name="human-handsup" size={24} color="#FFFFFF" />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.evergreen,
        tabBarInactiveTintColor: c.slate,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.line,
          // Design height 68 + system nav inset (3-button/gesture bar),
          // so labels never sit under Samsung/Android navigation buttons.
          height: 68 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 8 + insets.bottom,
        },
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 12 },
      }}
    >
      <Tabs.Screen name="today" options={{ title: 'Today', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen
        name="recipes"
        options={{ title: 'Recipes', tabBarIcon: tabIcon('book-open-variant') }}
      />
      <Tabs.Screen name="vision" options={{ title: 'Vision', tabBarIcon: VisionIcon }} />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: tabIcon('chart-line') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('account') }}
      />
    </Tabs>
  );
}
