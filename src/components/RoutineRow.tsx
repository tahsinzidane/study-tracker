import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/icons';
import { formatTimeOfDay } from '@/lib/routineTime';
import type { DailyRoutine } from '@/storage';
import { colors, hardShadowSm, panelBorder, typography } from '@/theme';

type RoutineRowProps = {
  routine: DailyRoutine;
  /** Next/upcoming item — highlighted with highlighter yellow (Block 3). */
  highlighted: boolean;
  onDeleteRequest: (routine: DailyRoutine) => void;
};

/**
 * Routine capsule (Block 3): time chip + title. The next upcoming routine
 * gets the student-highlighter fill (`#FEF08A`) with ink text/border so it
 * reads like a marker swipe on the manga page. Long-press deletes.
 */
export function RoutineRow({ routine, highlighted, onDeleteRequest }: RoutineRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${routine.title}, ${formatTimeOfDay(routine.timeOfDay)}`}
      accessibilityHint="Long press to delete"
      onLongPress={() => onDeleteRequest(routine)}
      delayLongPress={400}
      style={({ pressed }) => [
        panelBorder,
        hardShadowSm,
        {
          backgroundColor: highlighted ? colors.highlighter : colors.panel,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 14,
          opacity: pressed ? 0.85 : routine.isActive ? 1 : 0.55,
        },
      ]}>
      <View
        style={[
          panelBorder,
          {
            backgroundColor: highlighted ? colors.panel : colors.paper,
            paddingHorizontal: 10,
            paddingVertical: 6,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          },
        ]}>
        <Icon name="time-line" size={14} />
        <Text style={typography.label}>{formatTimeOfDay(routine.timeOfDay)}</Text>
      </View>

      <Text style={[typography.body, { flex: 1 }]} numberOfLines={2}>
        {routine.title}
      </Text>

      {highlighted ? (
        <View
          style={[
            panelBorder,
            { backgroundColor: colors.ink, paddingHorizontal: 8, paddingVertical: 4 },
          ]}>
          <Text style={[typography.label, { color: colors.paper, letterSpacing: 1 }]}>NEXT UP</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
