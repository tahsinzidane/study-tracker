import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { Card, ScreenHeader } from '@/components';
import { colors, typography } from '@/theme';

type SettingRow = { label: string; value: string };

const ROWS: SettingRow[] = [
  { label: 'Appearance', value: 'Paper / Ink' },
  { label: 'Notifications', value: 'Coming soon' },
  { label: 'Focus sounds', value: 'Coming soon' },
  { label: 'App version', value: Constants.expoConfig?.version ?? '1.0.0' },
];

export default function SettingsScreen() {
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Settings" onBack={() => router.back()} showMenu={false} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Card white>
          <Text style={typography.heading}>PREFERENCES</Text>
          <View style={{ marginTop: 14 }}>
            {ROWS.map((row, index) => (
              <View
                key={row.label}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 12,
                  borderTopWidth: index === 0 ? 0 : 2,
                  borderTopColor: colors.ink,
                }}>
                <Text style={typography.label}>{row.label.toUpperCase()}</Text>
                <Text style={[typography.bodySoft, { textAlign: 'right' }]}>{row.value}</Text>
              </View>
            ))}
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}
