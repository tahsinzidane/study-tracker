import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/icons';
import type { Task } from '@/storage';
import { colors, hardShadowSm, panelBorder, typography } from '@/theme';

type TaskRowProps = {
  task: Task;
  onToggle: (id: string) => void;
  onDeleteRequest: (task: Task) => void;
};

/**
 * Task capsule (Block 3): tap toggles done, long-press deletes
 * (same gesture pattern as subject pills on Home).
 */
export function TaskRow({ task, onToggle, onDeleteRequest }: TaskRowProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: task.isDone }}
      accessibilityLabel={task.title}
      accessibilityHint="Long press to delete"
      onPress={() => onToggle(task.id)}
      onLongPress={() => onDeleteRequest(task)}
      delayLongPress={400}
      style={({ pressed }) => [
        panelBorder,
        hardShadowSm,
        {
          backgroundColor: colors.panel,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 14,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View
        style={[
          panelBorder,
          {
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: task.isDone ? colors.ink : colors.panel,
          },
        ]}>
        {task.isDone ? <Icon name="check-line" size={16} color={colors.paper} /> : null}
      </View>
      <Text
        style={[
          typography.body,
          { flex: 1 },
          task.isDone && { textDecorationLine: 'line-through', color: colors.inkSoft },
        ]}>
        {task.title}
      </Text>
    </Pressable>
  );
}
