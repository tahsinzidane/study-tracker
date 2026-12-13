import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, HalftoneView, Input } from '@/components';
import { colors, typography } from '@/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setLoading(true);
    const result = await signIn(email, password);
    setLoading(false);
    if (result.error) setError(result.error);
    // On success the session gate redirects into the app automatically.
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 32,
        }}
        keyboardShouldPersistTaps="handled">
        {/* Manga masthead */}
        <View style={{ marginBottom: 28 }}>
          <HalftoneView
            rows={4}
            cols={7}
            opacity={0.16}
            style={{ position: 'absolute', top: -10, right: 0 }}
          />
          <Text style={typography.caption}>STUDY TRACKER</Text>
          <Text style={[typography.title, { marginTop: 4 }]}>WELCOME{'\n'}BACK</Text>
          <View style={{ width: 96, height: 3, backgroundColor: colors.ink, marginTop: 12 }} />
        </View>

        <Card white>
          <Input
            label="Email"
            icon="mail-line"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <Input
            label="Password"
            icon="lock-line"
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete="current-password"
            textContentType="password"
            containerStyle={{ marginTop: 16 }}
            error={error}
          />
          <Button
            label="Log in"
            icon="arrow-right-line"
            loading={loading}
            onPress={handleSubmit}
            style={{ marginTop: 20 }}
          />
        </Card>

        <Pressable
          accessibilityRole="link"
          onPress={() => router.replace('/(auth)/signup')}
          style={({ pressed }) => ({
            marginTop: 24,
            alignSelf: 'center',
            padding: 8,
            opacity: pressed ? 0.6 : 1,
          })}>
          <Text style={typography.caption}>
            NO ACCOUNT YET? <Text style={[typography.label, { color: colors.ink }]}>SIGN UP</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
