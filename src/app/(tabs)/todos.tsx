import { useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Text, View } from 'react-native';

import {
  AddRoutineModal,
  AddTaskModal,
  Button,
  FixedAddButton,
  HalftoneView,
  MangaModal,
  RoutineRow,
  ScreenHeader,
  TaskRow,
  TodoTopTabs,
  type TodoTab,
} from '@/components';
import { useTodos } from '@/hooks';
import { Icon } from '@/icons';
import { formatTimeOfDay } from '@/lib/routineTime';
import type { DailyRoutine, Task } from '@/storage';
import { colors, hardShadowSm, panelBorder, typography } from '@/theme';

type PendingDelete =
  | { kind: 'task'; item: Task }
  | { kind: 'routine'; item: DailyRoutine }
  | null;

/**
 * Todos (Block 3) — top tabs: Tasks (today's to-do items, persist until
 * done/deleted) and Routine (recurring daily items with reminders).
 * The add button is a pinned FAB outside the list, so it never scrolls
 * away. Long-press opens Edit / Delete options (local + Supabase + cancel
 * or reschedule reminder).
 */
export default function TodosScreen() {
  const {
    loading,
    tasks,
    routines,
    syncPending,
    notificationsBlocked,
    nextRoutineId,
    remainingCount,
    addTask,
    toggleTask,
    deleteTask,
    addRoutine,
    editRoutine,
    deleteRoutine,
  } = useTodos();

  const [tab, setTab] = useState<TodoTab>('tasks');
  const [addOpen, setAddOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [pendingLongPress, setPendingLongPress] = useState<DailyRoutine | null>(null);
  const [editTarget, setEditTarget] = useState<DailyRoutine | null>(null);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'task') await deleteTask(pendingDelete.item.id);
    else await deleteRoutine(pendingDelete.item.id);
    setPendingDelete(null);
  };

  /** The same modal serves "add" and "edit": `editTarget` decides which. */
  const handleRoutineSubmit = async (input: {
    title: string;
    timeOfDay: string;
    reminder_enabled: boolean;
  }) => {
    if (editTarget) await editRoutine(editTarget.id, input);
    else await addRoutine(input);
  };

  const listHeader = (
    <View>
      <Text style={[typography.caption, { letterSpacing: 1, marginBottom: 10 }]}>
        {tab === 'tasks'
          ? `${remainingCount} LEFT · LONG-PRESS TO DELETE`
          : `${routines.length} DAILY · LONG-PRESS FOR EDIT / DELETE`}
      </Text>

      {tab === 'routine' && notificationsBlocked && Platform.OS !== 'web' ? (
        <View
          style={[
            panelBorder,
            hardShadowSm,
            {
              backgroundColor: colors.panel,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              marginBottom: 12,
            },
          ]}>
          <Icon name="notification-3-line" size={16} />
          <Text style={[typography.caption, { color: colors.ink, flex: 1 }]}>
            Notifications are off — routine reminders won&apos;t fire. Turn permission on in
            system Settings.
          </Text>
        </View>
      ) : null}

      {syncPending ? (
        <Text style={[typography.label, { color: colors.inkSoft, marginBottom: 10 }]}>
          SYNC PENDING — WILL PUSH WHEN ONLINE
        </Text>
      ) : null}
    </View>
  );

  const emptyState = (
    <View
      style={[
        panelBorder,
        hardShadowSm,
        {
          alignItems: 'center',
          gap: 8,
          paddingVertical: 28,
          paddingHorizontal: 16,
          backgroundColor: colors.panel,
        },
      ]}>
      <HalftoneView rows={2} cols={5} dotSize={4} gap={5} opacity={0.5} />
      <Icon name={tab === 'tasks' ? 'checkbox-line' : 'time-line'} size={28} color={colors.inkFaint} />
      <Text style={typography.label}>{tab === 'tasks' ? 'NO TASKS YET' : 'NO ROUTINE YET'}</Text>
      <Text style={[typography.caption, { textAlign: 'center' }]}>
        {tab === 'tasks'
          ? 'Tap Add Task to plan what you will study today.'
          : 'Add your first class or tuition time to get a daily reminder.'}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Todos" />
      <TodoTopTabs
        value={tab}
        onChange={setTab}
        taskRemaining={remainingCount}
        routineCount={routines.length}
      />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator color={colors.ink} />
          <Text style={typography.label}>LOADING…</Text>
        </View>
      ) : tab === 'tasks' ? (
        <FlatList
          style={{ flex: 1 }}
          data={tasks}
          keyExtractor={(task) => task.id}
          renderItem={({ item }) => (
            <TaskRow
              task={item}
              onToggle={toggleTask}
              onDeleteRequest={(task) => setPendingDelete({ kind: 'task', item: task })}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={emptyState}
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
        />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={routines}
          keyExtractor={(routine) => routine.id}
          renderItem={({ item }) => (
            <RoutineRow
              routine={item}
              highlighted={item.id === nextRoutineId}
              onLongPressRequest={(routine) => setPendingLongPress(routine)}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={emptyState}
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
        />
      )}

      <FixedAddButton
        label={tab === 'tasks' ? 'Add Task' : 'Add Routine'}
        accessibilityLabel={tab === 'tasks' ? 'Add task' : 'Add routine'}
        onPress={() => setAddOpen(true)}
      />

      <AddTaskModal visible={addOpen && tab === 'tasks'} onClose={() => setAddOpen(false)} onSubmit={addTask} />
      <AddRoutineModal
        visible={(addOpen && tab === 'routine') || editTarget !== null}
        initial={editTarget ?? undefined}
        onClose={() => {
          setAddOpen(false);
          setEditTarget(null);
        }}
        onSubmit={handleRoutineSubmit}
      />

      {/* Long-press delete confirmation (routine deletes also cancel reminders) */}
      <MangaModal
        visible={pendingDelete !== null}
        title={pendingDelete?.kind === 'routine' ? 'DELETE ROUTINE?' : 'DELETE TASK?'}
        onClose={() => setPendingDelete(null)}>
        <Text style={[typography.body, { marginTop: 14 }]}>
          Remove <Text style={typography.button}>{pendingDelete?.item.title}</Text>
          {pendingDelete?.kind === 'routine'
            ? ` at ${formatTimeOfDay(pendingDelete.item.timeOfDay)}? Its daily reminder will be cancelled and it will be removed from sync.`
            : '? It will be removed from this device and from sync.'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Button
            style={{ flex: 1 }}
            label="Cancel"
            variant="secondary"
            onPress={() => setPendingDelete(null)}
          />
          <Button
            style={{ flex: 1 }}
            label="Delete"
            icon="delete-bin-line"
            onPress={confirmDelete}
          />
        </View>
      </MangaModal>

      {/* Long-press routine options: Edit or Delete (Block 3) */}
      <MangaModal
        visible={pendingLongPress !== null}
        title="ROUTINE OPTIONS"
        onClose={() => setPendingLongPress(null)}>
        <Text style={[typography.body, { marginTop: 14 }]}>
          <Text style={typography.button}>{pendingLongPress?.title}</Text>
          {pendingLongPress ? ` at ${formatTimeOfDay(pendingLongPress.timeOfDay)}` : ''}
        </Text>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Button
            style={{ flex: 1 }}
            label="Edit"
            icon="edit-line"
            onPress={() => {
              setEditTarget(pendingLongPress);
              setPendingLongPress(null);
            }}
          />
          <Button
            style={{ flex: 1 }}
            label="Delete"
            icon="delete-bin-line"
            onPress={() => {
              if (pendingLongPress) {
                setPendingDelete({ kind: 'routine', item: pendingLongPress });
              }
              setPendingLongPress(null);
            }}
          />
        </View>
      </MangaModal>
    </View>
  );
}
