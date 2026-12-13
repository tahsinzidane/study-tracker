import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Card, ScreenHeader } from '@/components';
import { Icon } from '@/icons';
import { colors, panelBorder, typography } from '@/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { session } = useAuth();

  const email = session?.user.email ?? '—';
  const createdAt = session?.user.created_at
    ? new Date(session.user.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—';

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScreenHeader title="Profile" onBack={() => router.back()} showMenu={false} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Card white>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View
              style={[
                panelBorder,
                {
                  width: 64,
                  height: 64,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.paper,
                },
              ]}>
              <Icon name="user-3-fill" size={30} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={typography.heading} numberOfLines={1}>
                READER
              </Text>
              <Text style={[typography.bodySoft, { marginTop: 4 }]} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </View>
        </Card>

        <Card>
          <Text style={typography.heading}>ACCOUNT</Text>
          <View
            style={{
              marginTop: 14,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
            <Text style={typography.label}>MEMBER SINCE</Text>
            <Text style={typography.body}>{createdAt}</Text>
          </View>
          <View
            style={{
              marginTop: 12,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
            <Text style={typography.label}>PROVIDER</Text>
            <Text style={typography.body}>EMAIL</Text>
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}
