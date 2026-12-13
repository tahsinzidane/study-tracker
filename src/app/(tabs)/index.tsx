import { ScrollView, Text, View } from 'react-native';

import { Button, Card, HalftoneView, ScreenHeader } from '@/components';
import { Icon } from '@/icons';
import { colors, typography } from '@/theme';

const SESSIONS = [
  { subject: 'Mathematics', minutes: 45 },
  { subject: 'History', minutes: 30 },
  { subject: 'Physics', minutes: 25 },
];

export default function HomeScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Home" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        {/* Today's study */}
        <Card white>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={typography.heading}>TODAY&apos;S STUDY</Text>
            <HalftoneView rows={2} cols={4} dotSize={4} gap={5} opacity={0.9} />
          </View>
          <View style={{ marginTop: 14, gap: 10 }}>
            {SESSIONS.map((session) => (
              <View
                key={session.subject}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  borderTopWidth: 2,
                  borderTopColor: colors.ink,
                  paddingTop: 10,
                }}>
                <Icon name="book-line" size={18} color={colors.inkSoft} />
                <Text style={[typography.body, { flex: 1 }]}>{session.subject}</Text>
                <Text style={typography.label}>{session.minutes} MIN</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Streak */}
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ flex: 1 }}>
              <Text style={typography.heading}>STREAK</Text>
              <Text style={[typography.bodySoft, { marginTop: 6 }]}>Days studied in a row.</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={typography.display}>7</Text>
              <Text style={typography.label}>DAYS</Text>
            </View>
          </View>
        </Card>

        <Button label="Start focus session" variant="secondary" icon="play-line" disabled />
      </ScrollView>
    </View>
  );
}
