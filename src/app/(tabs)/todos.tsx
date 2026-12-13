import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Button, Card, ScreenHeader } from '@/components';
import { Icon } from '@/icons';
import { colors, panelBorder, typography } from '@/theme';

type Task = { id: string; label: string; done: boolean };

const INITIAL_TASKS: Task[] = [
  { id: '1', label: 'Finish algebra worksheet', done: true },
  { id: '2', label: 'Read chapter 4', done: false },
  { id: '3', label: 'Review flashcards', done: false },
];

export default function TodosScreen() {
  const [tasks, setTasks] = useState(INITIAL_TASKS);

  function toggle(id: string) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    );
  }

  const remaining = tasks.filter((task) => !task.done).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Todos" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Card white>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={typography.heading}>TASKS</Text>
            <Text style={typography.label}>{remaining} LEFT</Text>
          </View>

          <View style={{ marginTop: 14 }}>
            {tasks.map((task, index) => (
              <Pressable
                key={task.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: task.done }}
                onPress={() => toggle(task.id)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 12,
                  borderTopWidth: index === 0 ? 0 : 2,
                  borderTopColor: colors.ink,
                  opacity: pressed ? 0.6 : 1,
                })}>
                <View
                  style={[
                    panelBorder,
                    {
                      width: 24,
                      height: 24,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: task.done ? colors.ink : colors.panel,
                    },
                  ]}>
                  {task.done ? <Icon name="check-line" size={16} color={colors.paper} /> : null}
                </View>
                <Text
                  style={[
                    typography.body,
                    task.done && { textDecorationLine: 'line-through', color: colors.inkSoft },
                  ]}>
                  {task.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Button label="Add task" variant="secondary" icon="add-line" disabled />
      </ScrollView>
    </View>
  );
}
