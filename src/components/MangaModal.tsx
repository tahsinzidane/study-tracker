import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from 'react-native';

import { Icon } from '@/icons';
import { colors, hardShadow, panelBorder, typography } from '@/theme';

type MangaModalProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Centered comic panel modal — ink-wash backdrop, white panel with
 * 2px border + hard offset shadow, title bar with a close button.
 * Used for "edit daily goal" and "add subject" (and reusable in later blocks).
 */
export function MangaModal({ visible, title, onClose, children }: MangaModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          backgroundColor: 'rgba(13,13,13,0.12)',
          justifyContent: 'center',
          paddingHorizontal: 24,
        }}>
        {/* Taps on the wash dismiss the panel; the panel sits above it. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onClose}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />

        <View style={[panelBorder, hardShadow, { backgroundColor: colors.panel, padding: 16 }]}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}>
            <Text style={[typography.heading, { flexShrink: 1 }]} numberOfLines={1}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
              onPress={onClose}
              style={({ pressed }) => ({ padding: 2, opacity: pressed ? 0.6 : 1 })}>
              <Icon name="close-line" size={22} />
            </Pressable>
          </View>

          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
