import { ScrollView, Text, View } from 'react-native';

import { Button, Card, HalftoneView, ScreenHeader } from '@/components';
import { Icon } from '@/icons';
import { colors, typography } from '@/theme';

export default function LobbyScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Lobby" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Card white>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={typography.heading}>FOCUS LOBBY</Text>
            <HalftoneView rows={2} cols={4} dotSize={4} gap={5} opacity={0.9} />
          </View>

          <View style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderWidth: 2,
                borderColor: colors.ink,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.paper,
              }}>
              <Icon name="group-2-line" size={34} />
            </View>
            <Text style={[typography.body, { textAlign: 'center' }]}>
              Study rooms are coming soon.{'\n'}Pull up a chair and stay focused.
            </Text>
          </View>
        </Card>

        <Button label="Join a room" variant="secondary" icon="arrow-right-line" disabled />
      </ScrollView>
    </View>
  );
}
