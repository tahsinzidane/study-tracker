import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/icons';
import { colors, typography } from '@/theme';

import { HalftoneView } from './HalftoneView';
import { OverflowMenu } from './OverflowMenu';

type ScreenHeaderProps = {
  title: string;
  /** Renders a back arrow when provided (stack screens). */
  onBack?: () => void;
  /** Show the 3-dot overflow menu (main tabs). Defaults to true. */
  showMenu?: boolean;
};

/**
 * Top header bar: halftone accent + screen title on the left,
 * 3-dot overflow menu on the right, 2px ink rule underneath.
 */
export function ScreenHeader({ title, onBack, showMenu = true }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        paddingTop: insets.top + 12,
        paddingBottom: 12,
        paddingHorizontal: 16,
        backgroundColor: colors.paper,
        borderBottomWidth: 2,
        borderBottomColor: colors.ink,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
            onPress={onBack}
            style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.6 : 1 })}>
            <Icon name="arrow-left-line" size={22} />
          </Pressable>
        ) : (
          <HalftoneView rows={3} cols={3} dotSize={4} gap={5} opacity={0.85} />
        )}
        <Text style={[typography.title, { flexShrink: 1 }]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      {showMenu ? <OverflowMenu /> : null}
    </View>
  );
}
