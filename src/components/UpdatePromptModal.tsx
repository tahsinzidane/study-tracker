import { useState } from 'react';
import { Text, View } from 'react-native';

import { typography } from '@/theme';

import { Button } from './Button';
import { MangaModal } from './MangaModal';

type UpdatePromptModalProps = {
  visible: boolean;
  /** Restart into the downloaded update. Resolve false if reload failed. */
  onRestart: () => Promise<boolean> | boolean;
  /** Dismiss for this session; the update still applies on next cold start. */
  onDismiss: () => void;
};

/**
 * "Update ready" prompt (OTA) — shown only after an update has finished
 * downloading in the background. Restarting is entirely the user's call,
 * so a focus session in progress is never interrupted without consent.
 */
export function UpdatePromptModal({ visible, onRestart, onDismiss }: UpdatePromptModalProps) {
  const [restarting, setRestarting] = useState(false);

  const restart = async () => {
    setRestarting(true);
    const ok = await onRestart();
    if (!ok) setRestarting(false);
    // On success reloadAsync restarts the JS runtime — this tree unmounts.
  };

  return (
    <MangaModal visible={visible} title="UPDATE READY!" onClose={onDismiss}>
      <Text style={[typography.body, { marginTop: 14 }]}>
        A new version of nerd has downloaded. Restart now to apply it — your subjects,
        tasks, routines and study history stay right where they are.
      </Text>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
        <Button
          style={{ flex: 1 }}
          label="Later"
          variant="secondary"
          disabled={restarting}
          onPress={onDismiss}
        />
        <Button
          style={{ flex: 1 }}
          label="Restart"
          icon="refresh-line"
          loading={restarting}
          onPress={restart}
        />
      </View>
    </MangaModal>
  );
}
