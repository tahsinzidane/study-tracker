import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/icons';
import { formatClockTime, formatDurationLabel } from '@/lib/format';
import type { StudySession } from '@/storage';
import { colors, panelBorder, typography } from '@/theme';

type SessionRowProps = {
  session: StudySession;
  /** Hides the top rule (used for the first row under a section header). */
  isFirst?: boolean;
  onDelete: (id: string) => void;
};

/**
 * One logged session: subject badge, duration, completion time, delete.
 * 2px top rule separates rows — the manga "table line" look.
 */
export function SessionRow({ session, isFirst = false, onDelete }: SessionRowProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        borderTopWidth: isFirst ? 0 : 2,
        borderTopColor: colors.ink,
      }}>
      <View
        style={[
          panelBorder,
          {
            backgroundColor: colors.panel,
            borderRadius: 999,
            paddingVertical: 4,
            paddingHorizontal: 10,
            maxWidth: '40%',
          },
        ]}>
        <Text numberOfLines={1} style={[typography.label, { fontSize: 10, letterSpacing: 1 }]}>
          {session.subject}
        </Text>
      </View>

      <View style={{ alignItems: 'flex-end', marginLeft: 'auto' }}>
        <Text style={typography.button}>{formatDurationLabel(session.durationSec)}</Text>
        <Text style={[typography.caption, { color: colors.inkSoft }]}>
          {formatClockTime(session.endedAt)}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${session.subject} session`}
        hitSlop={10}
        onPress={() => onDelete(session.id)}
        style={({ pressed }) => ({ padding: 2, opacity: pressed ? 1 : 0.55 })}>
        <Icon name="delete-bin-line" size={18} color={colors.inkSoft} />
      </Pressable>
    </View>
  );
}
