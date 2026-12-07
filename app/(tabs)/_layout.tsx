import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import 'leaflet/dist/leaflet.css';

// Shares one inventory between the Chest and Inventory tabs; it draws nothing, so the tabs look unchanged.
import { InventoryProvider } from '../../constants/inventory';
import { useTheme } from '../../constants/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Each tab shows a filled icon when selected and an outline icon otherwise.
function tabIcon(focusedIcon: IconName, unfocusedIcon: IconName) {
  return ({
    color,
    size,
    focused,
  }: {
    color: ColorValue;
    size: number;
    focused: boolean;
  }) => {
    const iconColor =
      typeof color === 'number' || color == null ? undefined : color;

    return (
      <Ionicons
        name={focused ? focusedIcon : unfocusedIcon}
        size={size}
        color={iconColor}
      />
    );
  };
}

export default function TabLayout() {
  const { colors } = useTheme();

  return (
    // Invisible wrapper: every tab inside can reach the same inventory.
    <InventoryProvider>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Map',
            tabBarIcon: tabIcon('map', 'map-outline'),
          }}
        />
        {/* The Chest tab (app/(tabs)/chest.tsx), in Leaderboard's old spot, with a cube icon for the chest. */}
        <Tabs.Screen
          name="chest"
          options={{
            title: 'Chest',
            tabBarIcon: tabIcon('cube', 'cube-outline'),
          }}
        />
        <Tabs.Screen
          name="inventory"
          options={{
            title: 'Inventory',
            tabBarIcon: tabIcon('briefcase', 'briefcase-outline'),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: tabIcon('settings', 'settings-outline'),
          }}
        />
      </Tabs>
    </InventoryProvider>
  );
}
