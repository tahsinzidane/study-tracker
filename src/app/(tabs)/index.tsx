import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import {
  Button,
  Card,
  FocusModeOverlay,
  HalftoneView,
  IconButton,
  Input,
  MangaModal,
  MangaPill,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  SessionRow,
  StreakBadge,
} from '@/components';
import {
  MAX_SUBJECT_NAME_LENGTH,
  useFocusNotification,
  useFocusTimer,
  useStudyData,
} from '@/hooks';
import { Icon } from '@/icons';
import { formatDurationLabel, formatGoalLabel, formatHMS, truncateLabel } from '@/lib/format';
import type { Subject } from '@/storage';
import { colors, panelBorder, typography } from '@/theme';

/**
 * Home — Block 2.
 * Offline-first: every read/write goes through AsyncStorage (see
 * `src/storage/studyStore.ts`), zero server calls for study data.
 *
 * Layout: A) Today's Progress  B) Focus Timer  C) Today's Study Log
 */
export default function HomeScreen() {
  const {
    loading,
    subjects,
    goalMinutes,
    todaySessions,
    todaySeconds,
    streak,
    addSubject,
    removeSubject,
    addSession,
    removeSession,
    updateGoal,
  } = useStudyData();
  const timer = useFocusTimer();
  const { ready: timerReady, subjectId, selectSubject } = timer;

  const [addOpen, setAddOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Subject | null>(null);
  const [subjectDraft, setSubjectDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState('');

  // Fall back to the first pill when nothing (or a deleted subject) is selected.
  const activeSubject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const canStart = Boolean(activeSubject);

  const { promptOnStart: promptFocusNotification } = useFocusNotification({
    ready: timerReady && !loading,
    running: timer.running,
    elapsedSec: timer.elapsedSec,
    subjectName: activeSubject?.name ?? null,
  });

  const params = useLocalSearchParams<{ focus?: string }>();
  const router = useRouter();

  // Tapping the ongoing timer notification deep-links to Home with focus=1.
  // Derive overlay visibility from the param instead of setting state in an
  // effect; closing the overlay consumes the one-shot param.
  const focusVisible = focusOpen || params.focus === '1';
  const closeFocusMode = () => {
    setFocusOpen(false);
    if (params.focus === '1') router.setParams({ focus: undefined });
  };

  // Live "today" figure: completed sessions + the running session, ticking
  // every second alongside the timer (used by Fullscreen Focus Mode).
  const liveTodaySeconds = todaySeconds + (timer.running ? timer.elapsedSec : 0);

  useEffect(() => {
    if (!timerReady || subjects.length === 0) return;
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) {
      selectSubject(subjects[0].id);
    }
  }, [timerReady, subjectId, subjects, selectSubject]);

  const goalSeconds = goalMinutes * 60;
  const rawPercent = goalSeconds > 0 ? Math.round((todaySeconds / goalSeconds) * 100) : 0;
  const barPercent = Math.min(100, Math.max(0, rawPercent));

  /* ------------------------------ handlers ----------------------------- */

  const closeAddModal = () => {
    setAddOpen(false);
    setSubjectDraft('');
  };

  const handleToggle = () => {
    // Only an explicit Start asks for notification permission; resume already
    // has it (or stays silently off when denied).
    if (!timer.running) promptFocusNotification();
    timer.toggle();
  };

  const submitSubject = async () => {
    const created = await addSubject(subjectDraft);
    closeAddModal();
    if (created) selectSubject(created.id);
  };

  const openGoalModal = () => {
    setGoalDraft(String(goalMinutes));
    setGoalOpen(true);
  };

  const submitGoal = async () => {
    const parsed = Number.parseInt(goalDraft.replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(parsed) && parsed > 0) await updateGoal(parsed);
    setGoalOpen(false);
  };

  /* --------------------------- subject delete -------------------------- */

  // The pill being deleted is the one holding the current session…
  const pendingIsActive = Boolean(
    pendingDelete && (pendingDelete.id === subjectId || pendingDelete.id === activeSubject?.id),
  );
  // …and it still has running/paused-unsaved time: block the delete so the
  // session log never loses its real subject name.
  const deleteBlocked = pendingIsActive && (timer.running || timer.elapsedSec > 0);
  const deleteBlockReason = timer.running
    ? 'PAUSE OR FINISH YOUR SESSION FIRST.'
    : 'FINISH YOUR CURRENT SESSION FIRST.';

  const confirmDeleteSubject = async () => {
    if (!pendingDelete || deleteBlocked) return;
    const remaining = subjects.filter((s) => s.id !== pendingDelete.id);
    await removeSubject(pendingDelete.id);
    // Fall back to the first remaining subject, or clear the selection —
    // with no valid subject selected, Start stays disabled.
    selectSubject(remaining[0]?.id ?? null);
    setPendingDelete(null);
  };

  const handleFinish = () => {
    const result = timer.finish();
    if (!result) return;
    // The visible chip is the source of truth for what the user was studying.
    const subjectId = activeSubject?.id ?? result.subjectId ?? 'unknown';
    const subject = activeSubject?.name ?? 'Unknown';
    addSession({
      subjectId,
      subject,
      // Reconstruct the run start so the log reflects the real window.
      startedAt: Date.now() - result.durationSec * 1000,
      durationSec: result.durationSec,
    });
  };

  /* -------------------------------- render ----------------------------- */

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Home" />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator color={colors.ink} />
          <Text style={typography.label}>LOADING…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
          {/* A. Today's Progress */}
          <Card white>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
              }}>
              <View style={{ flex: 1 }}>
                <Text style={typography.heading}>TODAY&apos;S PROGRESS</Text>
                <Text
                  style={[typography.display, { marginTop: 10, fontSize: 38, lineHeight: 44 }]}>
                  {formatDurationLabel(todaySeconds)}
                </Text>
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  <Text style={[typography.label, { color: colors.inkSoft }]}>
                    GOAL {formatGoalLabel(goalMinutes)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit daily goal"
                    hitSlop={10}
                    onPress={openGoalModal}
                    style={({ pressed }) => ({ padding: 2, opacity: pressed ? 0.6 : 1 })}>
                    <Icon name="edit-line" size={14} color={colors.inkSoft} />
                  </Pressable>
                </View>
              </View>
              <StreakBadge count={streak} />
            </View>

            <ProgressBar percent={barPercent} style={{ marginTop: 14 }} />

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 8,
              }}>
              <Text style={typography.caption}>
                {todaySessions.length} session{todaySessions.length === 1 ? '' : 's'} logged
              </Text>
              <Text style={typography.label}>{rawPercent}%</Text>
            </View>
          </Card>

          {/* B. Focus Timer */}
          <Card>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}>
              <Text style={typography.heading}>FOCUS TIMER</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <HalftoneView rows={2} cols={4} dotSize={4} gap={5} opacity={0.9} />
                <IconButton
                  icon="fullscreen-line"
                  label="Open fullscreen focus mode"
                  onPress={() => setFocusOpen(true)}
                />
              </View>
            </View>

            {/* Subject chips — or the first-run prompt when none exist yet */}
            {subjects.length === 0 ? (
              <View
                style={[
                  panelBorder,
                  {
                    backgroundColor: colors.paper,
                    alignItems: 'center',
                    gap: 10,
                    padding: 20,
                    marginTop: 12,
                  },
                ]}>
                <HalftoneView rows={2} cols={5} dotSize={4} gap={5} opacity={0.5} />
                <Text style={typography.label}>NO SUBJECTS YET</Text>
                <Text style={[typography.caption, { textAlign: 'center' }]}>
                  Create your own subjects — then pick one to start focusing.
                </Text>
                <Button
                  label="Add Subject"
                  icon="add-line"
                  onPress={() => setAddOpen(true)}
                  style={{ alignSelf: 'stretch', marginTop: 4 }}
                />
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingRight: 8, paddingVertical: 2 }}
                style={{ marginTop: 12 }}>
                {subjects.map((subject) => (
                  <MangaPill
                    key={subject.id}
                    label={truncateLabel(subject.name, 8)}
                    accessibilityLabel={subject.name}
                    selected={activeSubject?.id === subject.id}
                    onPress={() => selectSubject(subject.id)}
                    onLongPress={() => setPendingDelete(subject)}
                  />
                ))}
                <MangaPill label="ADD" icon="add-line" onPress={() => setAddOpen(true)} />
              </ScrollView>
            )}
            {subjects.length > 0 ? (
              <Text
                style={[
                  typography.caption,
                  { color: colors.inkFaint, marginTop: 6, letterSpacing: 1 },
                ]}>
                LONG-PRESS A PILL TO DELETE
              </Text>
            ) : null}

            {/* Timer readout */}
            <View style={{ alignItems: 'center', paddingVertical: 18 }}>
              <Text
                style={[
                  typography.display,
                  { fontSize: 46, lineHeight: 54, letterSpacing: 2 },
                ]}>
                {formatHMS(timer.elapsedSec)}
              </Text>
              <Text style={[typography.label, { color: colors.inkSoft, marginTop: 6 }]}>
                {activeSubject ? activeSubject.name : 'NO SUBJECT'}
              </Text>
            </View>

            {/* Controls */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button
                style={{ flex: 1 }}
                variant="primary"
                icon={timer.running ? 'pause-line' : 'play-line'}
                label={timer.running ? 'Pause' : 'Start'}
                disabled={!canStart}
                onPress={handleToggle}
              />
              <Button
                style={{ flex: 1 }}
                variant="secondary"
                icon="check-line"
                label="Finish & Save"
                disabled={timer.elapsedSec <= 0}
                onPress={handleFinish}
              />
            </View>
            {!canStart ? (
              <Text
                style={[typography.caption, { marginTop: 10, textAlign: 'center' }]}>
                ADD &amp; SELECT A SUBJECT TO START.
              </Text>
            ) : null}
          </Card>

          {/* C. Today's Study Log */}
          <Card white>
            <SectionHeader
              title="TODAY'S SESSIONS"
              count={todaySessions.length}
              countLabel="SESSION"
            />

            {todaySessions.length === 0 ? (
              <View
                style={[
                  panelBorder,
                  {
                    alignItems: 'center',
                    gap: 8,
                    paddingVertical: 28,
                    paddingHorizontal: 16,
                    marginTop: 8,
                    backgroundColor: colors.paper,
                  },
                ]}>
                <Icon name="time-line" size={28} color={colors.inkFaint} />
                <Text style={typography.label}>NO SESSIONS YET</Text>
                <Text style={[typography.caption, { textAlign: 'center' }]}>
                  Start your first focus run — it will show up here.
                </Text>
              </View>
            ) : (
              <View style={{ marginTop: 4 }}>
                {todaySessions.map((session, index) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    isFirst={index === 0}
                    onDelete={removeSession}
                  />
                ))}
              </View>
            )}
          </Card>
        </ScrollView>
      )}

      {/* Add subject modal */}
      <MangaModal visible={addOpen} title="ADD SUBJECT" onClose={closeAddModal}>
        <Input
          containerStyle={{ marginTop: 14 }}
          label="SUBJECT NAME"
          placeholder="e.g. Physics"
          value={subjectDraft}
          onChangeText={setSubjectDraft}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={MAX_SUBJECT_NAME_LENGTH}
          returnKeyType="done"
          onSubmitEditing={submitSubject}
        />
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Button style={{ flex: 1 }} label="Cancel" variant="secondary" onPress={closeAddModal} />
          <Button
            style={{ flex: 1 }}
            label="Add"
            icon="add-line"
            disabled={!subjectDraft.trim()}
            onPress={submitSubject}
          />
        </View>
      </MangaModal>

      {/* Edit daily goal modal */}
      <MangaModal visible={goalOpen} title="DAILY GOAL" onClose={() => setGoalOpen(false)}>
        <Input
          containerStyle={{ marginTop: 14 }}
          label="MINUTES PER DAY"
          placeholder="180"
          keyboardType="number-pad"
          value={goalDraft}
          onChangeText={setGoalDraft}
          maxLength={4}
          returnKeyType="done"
          onSubmitEditing={submitGoal}
        />
        <Text style={[typography.caption, { marginTop: 8 }]}>
          Current target: {formatGoalLabel(goalMinutes)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Button
            style={{ flex: 1 }}
            label="Cancel"
            variant="secondary"
            onPress={() => setGoalOpen(false)}
          />
          <Button style={{ flex: 1 }} label="Save" icon="check-line" onPress={submitGoal} />
        </View>
      </MangaModal>

      {/* Delete subject confirmation */}
      <MangaModal
        visible={pendingDelete !== null}
        title="DELETE SUBJECT?"
        onClose={() => setPendingDelete(null)}>
        <Text style={[typography.body, { marginTop: 14 }]}>
          Remove <Text style={typography.button}>{pendingDelete?.name}</Text> from your subject
          list? Sessions you&apos;ve already logged stay in your history.
        </Text>

        {deleteBlocked ? (
          <View
            style={[
              panelBorder,
              {
                backgroundColor: colors.paper,
                marginTop: 14,
                paddingHorizontal: 10,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              },
            ]}>
            <Icon name="information-line" size={16} />
            <Text style={[typography.caption, { color: colors.ink, flex: 1 }]}>
              {deleteBlockReason}
            </Text>
          </View>
        ) : null}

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
            disabled={deleteBlocked}
            onPress={confirmDeleteSubject}
          />
        </View>
      </MangaModal>

      {/* C. Fullscreen Focus Mode */}
      <FocusModeOverlay
        visible={focusVisible}
        onClose={closeFocusMode}
        running={timer.running}
        elapsedSec={timer.elapsedSec}
        liveTodaySeconds={liveTodaySeconds}
        subjectName={activeSubject?.name ?? null}
        canStart={canStart}
        onToggle={handleToggle}
        onFinish={handleFinish}
      />
    </View>
  );
}
