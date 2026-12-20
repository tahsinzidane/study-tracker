import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, Switch, Text, View } from 'react-native';

import { Icon } from '@/icons';
import { formatClockTime } from '@/lib/format';
import { isValidTimeOfDay, timeOfDayFromDate } from '@/lib/routineTime';
import { colors, hardShadowSm, panelBorder, typography } from '@/theme';

import { Button } from './Button';
import { Input } from './Input';
import { MangaModal } from './MangaModal';

type AddRoutineModalProps = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (input: { title: string; timeOfDay: string; reminder_enabled: boolean }) => Promise<unknown> | unknown;
  /** When set, the modal edits this existing routine (title/time/reminder). */
  initial?: { title?: string; timeOfDay?: string; reminder_enabled?: boolean };
};

function nextHourFromNow(): Date {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
}

/**
 * Add-routine modal (Block 3): title + daily time. Native time picker on
 * iOS/Android (prompting happens in the submit handler, not here); a
 * validated `HH:mm` text field on web, where the native picker has no UI.
 */
export function AddRoutineModal(props: AddRoutineModalProps) {
  const { visible, initial } = props;
  // Remount the form whenever the modal opens for a different routine (or
  // for "add") so the state initializers re-seed it.
  const seedKey = visible
    ? initial
      ? `edit:${initial.title ?? ''}:${initial.timeOfDay ?? ''}:${initial.reminder_enabled ?? ''}`
      : 'add'
    : 'closed';
  return <AddRoutineForm key={seedKey} {...props} />;
}

function AddRoutineForm({ visible, onClose, onSubmit, initial }: AddRoutineModalProps) {
  const isWeb = Platform.OS === 'web';
  const [title, setTitle] = useState(initial?.title ?? '');
  const [picked, setPicked] = useState<Date>(() => {
    if (initial?.timeOfDay) {
      const [h, m] = initial.timeOfDay.split(':').map(Number);
      const date = new Date();
      date.setHours(h, m, 0, 0);
      return date;
    }
    return nextHourFromNow();
  });
  const [showPicker, setShowPicker] = useState(false);
  const [webTime, setWebTime] = useState(initial?.timeOfDay ?? '09:00');
  const [reminderEnabled, setReminderEnabled] = useState(initial?.reminder_enabled ?? true);

  const reset = () => {
    setTitle('');
    setPicked(nextHourFromNow());
    setShowPicker(false);
    setWebTime('09:00');
    setReminderEnabled(true);
  };

  const close = () => {
    reset();
    onClose();
  };

  const timeOfDay = isWeb ? webTime.trim() : timeOfDayFromDate(picked);
  const timeValid = isValidTimeOfDay(timeOfDay);
  const canSubmit = title.trim().length > 0 && timeValid;

  const submit = async () => {
    if (!canSubmit) return;
    await onSubmit({ title: title.trim(), timeOfDay, reminder_enabled: reminderEnabled });
    close();
  };

  const togglePicker = () => {
    if (!showPicker) Keyboard.dismiss();
    setShowPicker((v) => !v);
  };

  return (
    <MangaModal visible={visible} title={initial ? 'EDIT ROUTINE' : 'ADD ROUTINE'} onClose={close}>
      <Input
        containerStyle={{ marginTop: 14 }}
        label="TITLE"
        placeholder="e.g. Class, Private / Tuition"
        value={title}
        onChangeText={setTitle}
        autoCapitalize="sentences"
        autoCorrect={false}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      <Text style={[typography.label, { marginTop: 14, marginBottom: 6 }]}>DAILY TIME</Text>
      {isWeb ? (
        <Input
          icon="time-line"
          placeholder="09:00"
          value={webTime}
          onChangeText={setWebTime}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          error={webTime.trim() && !timeValid ? 'Use 24h HH:mm, e.g. 15:00' : null}
        />
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Daily time, ${formatClockTime(picked.getTime())}. Tap to change.`}
            onPress={togglePicker}
            style={({ pressed }) => [
              panelBorder,
              hardShadowSm,
              {
                backgroundColor: colors.panel,
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: 48,
                paddingHorizontal: 12,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Icon name="time-line" size={18} color={colors.inkSoft} />
            <Text style={[typography.body, { flex: 1, marginLeft: 10 }]}>
              {formatClockTime(picked.getTime())}
            </Text>
            <Icon name="arrow-down-s-line" size={18} color={colors.inkSoft} />
          </Pressable>

          {showPicker ? (
            <View style={[panelBorder, { backgroundColor: colors.paper, marginTop: 8 }]}>
              <DateTimePicker
                value={picked}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                is24Hour={false}
                accentColor={colors.ink}
                textColor={colors.ink}
                onChange={(event, date) => {
                  if (Platform.OS === 'android') setShowPicker(false);
                  if (date && event.type === 'set') setPicked(date);
                }}
              />
              {Platform.OS === 'ios' ? (
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    borderTopWidth: 2,
                    borderTopColor: colors.ink,
                  }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Done picking time"
                    onPress={() => setShowPicker(false)}
                    style={({ pressed }) => ({
                      paddingVertical: 10,
                      paddingHorizontal: 16,
                      opacity: pressed ? 0.6 : 1,
                    })}>
                    <Text style={typography.label}>DONE</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}

      <Text style={[typography.label, { marginTop: 14, marginBottom: 6 }]}>DAILY REMINDER</Text>
      <View
        style={[
          panelBorder,
          hardShadowSm,
          {
            backgroundColor: colors.panel,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingHorizontal: 12,
            paddingVertical: 10,
          },
        ]}>
        <Text style={[typography.body, { flex: 1 }]}>Daily reminder?</Text>
        <Switch
          value={reminderEnabled}
          onValueChange={setReminderEnabled}
          trackColor={{ false: colors.paperPressed, true: colors.ink }}
          thumbColor={colors.panel}
          accessibilityLabel="Daily reminder"
        />
      </View>

      <Text style={[typography.caption, { marginTop: 10 }]}>
        {reminderEnabled
          ? `You'll get a reminder every day at ${isWeb ? webTime : formatClockTime(picked.getTime())}.`
          : 'Reminders are off for this routine — no notification will be scheduled.'}
      </Text>

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
        <Button style={{ flex: 1 }} label="Cancel" variant="secondary" onPress={close} />
        <Button
          style={{ flex: 1 }}
          label={initial ? 'Save' : 'Add'}
          icon={initial ? 'check-line' : 'add-line'}
          disabled={!canSubmit}
          onPress={submit}
        />
      </View>
    </MangaModal>
  );
}
