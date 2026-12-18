import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/icons';
import { colors, hardShadowSm, panelBorder, typography } from '@/theme';

export type TodoTab = 'tasks' | 'routine';

type TodoTopTabsProps = {
  value: TodoTab;
  onChange: (tab: TodoTab) => void;
  taskRemaining: number;
  routineCount: number;
};

const TABS: {
  key: TodoTab;
  label: string;
  iconSelected: 'checkbox-fill' | 'time-fill';
  icon: 'checkbox-line' | 'time-line';
}[] = [
  { key: 'tasks', label: 'Tasks', iconSelected: 'checkbox-fill', icon: 'checkbox-line' },
  { key: 'routine', label: 'Routine', iconSelected: 'time-fill', icon: 'time-line' },
];

/**
 * Top tab bar for the Todos screen (Block 3): segmented manga bar —
 * selected tab inverts to solid ink, exactly like a selected MangaPill.
 */
export function TodoTopTabs({ value, onChange, taskRemaining, routineCount }: TodoTopTabsProps) {
  return (
    <View
      style={[
        panelBorder,
        hardShadowSm,
        { backgroundColor: colors.panel, flexDirection: 'row', marginHorizontal: 16, marginTop: 16 },
      ]}>
      {TABS.map((tab, index) => {
        const selected = value === tab.key;
        const count = tab.key === 'tasks' ? taskRemaining : routineCount;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${tab.label}, ${count}`}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => ({
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingVertical: 12,
              paddingHorizontal: 8,
              backgroundColor: selected ? colors.ink : pressed ? colors.paperPressed : colors.panel,
              borderLeftWidth: index === 0 ? 0 : 2,
              borderLeftColor: colors.ink,
            })}>
            <Icon
              name={selected ? tab.iconSelected : tab.icon}
              size={18}
              color={selected ? colors.paper : colors.ink}
            />
            <Text
              style={[
                typography.label,
                { color: selected ? colors.paper : colors.ink, letterSpacing: 1.2 },
              ]}>
              {tab.label.toUpperCase()}
            </Text>
            <Text
              style={[
                typography.caption,
                { color: selected ? colors.paper : colors.inkFaint },
              ]}>
              {count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
