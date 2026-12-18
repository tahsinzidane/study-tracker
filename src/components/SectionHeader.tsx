import { View, Text } from 'react-native';

import { colors, typography } from '@/theme';

type SectionHeaderProps = {
  title: string;
  /** Optional trailing count, e.g. `3`. */
  count?: number;
  /** Unit shown after the count (pluralized automatically). */
  countLabel?: string;
};

/**
 * Section heading for card lists: uppercase title on the left,
 * muted count on the right.
 */
export function SectionHeader({ title, count, countLabel = 'ITEMS' }: SectionHeaderProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 4,
      }}>
      <Text style={typography.heading}>{title}</Text>
      {typeof count === 'number' ? (
        <Text style={[typography.label, { color: colors.inkSoft }]}>
          {count} {countLabel}
          {count === 1 ? '' : 'S'}
        </Text>
      ) : null}
    </View>
  );
}
