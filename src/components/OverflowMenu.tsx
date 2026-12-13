import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { Icon, type IconName } from '@/icons';
import { colors, hardShadow, panelBorder, typography } from '@/theme';

type MenuItem = {
  key: string;
  label: string;
  icon: IconName;
  onPress: () => void;
};

/**
 * 3-dot overflow menu — hard-shadowed dropdown panel with a dismiss backdrop.
 * Options: Profile, Settings, Logout (Supabase signOut).
 */
export function OverflowMenu() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signOut } = useAuth();

  const items: MenuItem[] = [
    { key: 'profile', label: 'Profile', icon: 'user-3-line', onPress: () => router.push('/profile') },
    { key: 'settings', label: 'Settings', icon: 'settings-4-line', onPress: () => router.push('/settings') },
    {
      key: 'logout',
      label: 'Logout',
      icon: 'logout-box-r-line',
      onPress: async () => {
        setOpen(false);
        // Session gate redirects to Login automatically on sign-out.
        await signOut();
      },
    },
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        hitSlop={12}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          paddingVertical: 4,
          paddingHorizontal: 6,
          opacity: pressed ? 0.6 : 1,
        })}>
        <Icon name="more-2-fill" size={24} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)}>
          {/* Slight ink wash so the panel pops, still monochrome. */}
          <View style={{ flex: 1, backgroundColor: 'rgba(13,13,13,0.12)' }} />
        </Pressable>

        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: insets.top + 56,
            right: 16,
          }}>
          <View style={[panelBorder, hardShadow, { backgroundColor: colors.panel, width: 200 }]}>
            {items.map((item, index) => {
              const isLogout = item.key === 'logout';
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={item.onPress}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 14,
                    paddingHorizontal: 14,
                    backgroundColor: pressed ? colors.paperPressed : colors.panel,
                    borderTopWidth: index === 0 ? 0 : 2,
                    borderTopColor: colors.ink,
                  })}>
                  <Icon name={item.icon} size={18} color={isLogout ? colors.ink : colors.inkSoft} />
                  <Text
                    style={[
                      typography.label,
                      { color: colors.ink, letterSpacing: 1.2 },
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}
