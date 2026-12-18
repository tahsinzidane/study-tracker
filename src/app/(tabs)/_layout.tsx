import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ColorValue } from 'react-native';

import { Icon, type IconName } from '@/icons';
import { colors } from '@/theme';

function tabIcon(name: IconName, fillName: IconName) {
  return function TabBarIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <Icon name={focused ? fillName : name} size={24} color={String(color ?? colors.ink)} />;
  };
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Icon-only tab bar (Block 3): labels hidden, `title` kept for accessibility.
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.paper,
          borderTopWidth: 2,
          borderTopColor: colors.ink,
          height: 58 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: tabIcon('home-5-line', 'home-5-fill'),
        }}
      />
      <Tabs.Screen
        name="todos"
        options={{
          title: 'Todos',
          tabBarIcon: tabIcon('checkbox-line', 'checkbox-fill'),
        }}
      />
      <Tabs.Screen
        name="lobby"
        options={{
          title: 'Lobby',
          // Classroom / group-study icon (Block 3).
          tabBarIcon: tabIcon('group-2-line', 'group-2-fill'),
        }}
      />
    </Tabs>
  );
}
