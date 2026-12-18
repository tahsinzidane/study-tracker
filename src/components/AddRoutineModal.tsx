import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View } from 'react-native';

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
  onSubmit: (input: { title: string; timeOfDay: string }) => Promise<unknown> | unknown;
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
export function AddRoutineModal({ visible, onClose, onSubmit }: AddRoutineModalProps) {
  const isWeb = Platform.OS === 'web';
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<Date>(() => nextHourFromNow());
  const [showPicker, setShowPicker] = useState(false);
  const [webTime, setWebTime] = useState('09:00');

  const reset = () => {
    setTitle('');
    setPicked(nextHourFromNow());
    setShowPicker(false);
    setWebTime('09:00');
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
    await onSubmit({ title: title.trim(), timeOfDay });
    close();
  };

  const togglePicker = () => {
    if (!showPicker) Keyboard.dismiss();
    setShowPicker((v) => !v);
  };

  return (
    <MangaModal visible={visible} title="ADD ROUTINE" onClose={close}>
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

      <Text style={[typography.caption, { marginTop: 10 }]}>
        You&apos;ll get a reminder every day at {isWeb ? webTime : formatClockTime(picked.getTime())}.
      </Text>

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
        <Button style={{ flex: 1 }} label="Cancel" variant="secondary" onPress={close} />
        <Button
          style={{ flex: 1 }}
          label="Add"
          icon="add-line"
          disabled={!canSubmit}
          onPress={submit}
        />
      </View>
    </MangaModal>
  );
}
