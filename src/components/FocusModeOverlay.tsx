import { Modal, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDurationLabel, formatHMS } from '@/lib/format';
import { colors, panelBorder, typography } from '@/theme';

import { Button } from './Button';
import { Card } from './Card';
import { HalftoneView } from './HalftoneView';
import { IconButton } from './IconButton';

type FocusModeOverlayProps = {
  visible: boolean;
  /** Minimize back to Home — the timer keeps running. */
  onClose: () => void;
  running: boolean;
  /** Current session elapsed seconds. */
  elapsedSec: number;
  /** Today's total including the live running session. */
  liveTodaySeconds: number;
  /** Name of the selected subject, or null when none is selected. */
  subjectName: string | null;
  /** False when no subject has been created/selected — Start stays disabled. */
  canStart: boolean;
  onToggle: () => void;
  onFinish: () => void;
};

/**
 * Fullscreen Focus Mode — a full-bleed modal that covers the top header and
 * bottom tab bar (status bar stays visible). Distraction-free readouts:
 * today's live total + current subject session timer, with the same
 * Start/Pause and Finish & Save controls as the Home card.
 */
export function FocusModeOverlay({
  visible,
  onClose,
  running,
  elapsedSec,
  liveTodaySeconds,
  subjectName,
  canStart,
  onToggle,
  onFinish,
}: FocusModeOverlayProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        {/* Top bar: halftone + title left, minimize top-right */}
        <View
          style={{
            paddingTop: insets.top + 12,
            paddingBottom: 12,
            paddingHorizontal: 16,
            backgroundColor: colors.paper,
            borderBottomWidth: 2,
            borderBottomColor: colors.ink,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <HalftoneView rows={3} cols={3} dotSize={4} gap={5} opacity={0.85} />
            <Text style={[typography.title, { flexShrink: 1 }]} numberOfLines={1}>
              FOCUS MODE
            </Text>
          </View>
          <IconButton
            icon="fullscreen-exit-line"
            label="Exit fullscreen focus mode"
            onPress={onClose}
          />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
          {/* 1. Today's live cumulative total */}
          <Card white>
            <Text style={typography.heading}>TODAY&apos;S TOTAL</Text>
            <Text
              style={[typography.display, { marginTop: 10, fontSize: 44, lineHeight: 50 }]}>
              {formatDurationLabel(liveTodaySeconds)}
            </Text>
            <Text style={[typography.caption, { marginTop: 4 }]}>
              Includes the running session, live.
            </Text>
          </Card>

          {/* 2. Current subject + active session timer */}
          <Card>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}>
              <Text style={typography.heading}>CURRENT SESSION</Text>
              <HalftoneView rows={2} cols={4} dotSize={4} gap={5} opacity={0.9} />
            </View>

            <View
              style={{
                alignItems: 'center',
                gap: 8,
                marginTop: 16,
                marginBottom: 4,
              }}>
              <View
                style={[
                  panelBorder,
                  {
                    backgroundColor: subjectName ? colors.ink : colors.panel,
                    borderRadius: 999,
                    paddingVertical: 6,
                    paddingHorizontal: 14,
                    maxWidth: '100%',
                  },
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    typography.label,
                    { color: subjectName ? colors.paper : colors.inkSoft, letterSpacing: 1 },
                  ]}>
                  {subjectName ?? 'NO SUBJECT'}
                </Text>
              </View>

              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                minimumFontScale={0.7}
                style={[
                  typography.display,
                  {
                    fontSize: 52,
                    lineHeight: 60,
                    letterSpacing: 1,
                  },
                ]}>
                {formatHMS(elapsedSec)}
              </Text>
            </View>

            {/* Controls — same handlers as the Home card, state stays in sync */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button
                style={{ flex: 1 }}
                variant="primary"
                icon={running ? 'pause-line' : 'play-line'}
                label={running ? 'Pause' : 'Start'}
                disabled={!canStart}
                onPress={onToggle}
              />
              <Button
                style={{ flex: 1 }}
                variant="secondary"
                icon="check-line"
                label="Finish & Save"
                disabled={elapsedSec <= 0}
                onPress={onFinish}
              />
            </View>

            {!canStart ? (
              <Text
                style={[typography.caption, { marginTop: 10, textAlign: 'center' }]}>
                ADD &amp; SELECT A SUBJECT TO START.
              </Text>
            ) : null}
          </Card>
        </ScrollView>
      </View>
    </Modal>
  );
}
