import { colors } from '@nextme/ui';
import { Tabs } from 'expo-router';
import React from 'react';
import { Text, type ColorValue } from 'react-native';

function tabIcon(label: string) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 11, fontWeight: '600' }}>{label}</Text>;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.light.evergreen,
        tabBarInactiveTintColor: colors.light.slate,
      }}
    >
      <Tabs.Screen name="today" options={{ title: 'Today', tabBarIcon: tabIcon('Today') }} />
      <Tabs.Screen name="recipes" options={{ title: 'Recipes', tabBarIcon: tabIcon('Recipes') }} />
      <Tabs.Screen name="vision" options={{ title: 'Vision', tabBarIcon: tabIcon('Vision') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: tabIcon('Progress') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('Profile') }} />
    </Tabs>
  );
}
