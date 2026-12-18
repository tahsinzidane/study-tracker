import { useState } from 'react';
import { View } from 'react-native';

import { Button } from './Button';
import { Input } from './Input';
import { MangaModal } from './MangaModal';

type AddTaskModalProps = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (title: string) => Promise<unknown> | unknown;
};

/** Add-task bottom-panel modal — mirrors Home's "Add subject" flow. */
export function AddTaskModal({ visible, onClose, onSubmit }: AddTaskModalProps) {
  const [draft, setDraft] = useState('');

  const close = () => {
    setDraft('');
    onClose();
  };

  const submit = async () => {
    if (!draft.trim()) return;
    await onSubmit(draft);
    close();
  };

  return (
    <MangaModal visible={visible} title="ADD TASK" onClose={close}>
      <Input
        containerStyle={{ marginTop: 14 }}
        label="TASK"
        placeholder="e.g. Finish algebra worksheet"
        value={draft}
        onChangeText={setDraft}
        autoCapitalize="sentences"
        autoCorrect={false}
        maxLength={80}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
        <Button style={{ flex: 1 }} label="Cancel" variant="secondary" onPress={close} />
        <Button
          style={{ flex: 1 }}
          label="Add"
          icon="add-line"
          disabled={!draft.trim()}
          onPress={submit}
        />
      </View>
    </MangaModal>
  );
}
