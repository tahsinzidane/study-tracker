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
import { Icon } from '@/icons';
import { colors, typography } from '@/theme';

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [emailConfirmationRequired, setEmailConfirmationRequired] = useState(false);

  async function handleSubmit() {
    setError(null);
    if (!email.trim() || !password || !confirm) {
      setError('All fields are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const result = await signUp(email, password);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.emailConfirmationRequired) {
      setEmailConfirmationRequired(true);
    }
    // Otherwise a session was created and the gate redirects automatically.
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
          <Text style={[typography.title, { marginTop: 4 }]}>JOIN THE{'\n'}STUDY CLUB</Text>
          <View style={{ width: 96, height: 3, backgroundColor: colors.ink, marginTop: 12 }} />
        </View>

        {emailConfirmationRequired ? (
          <Card white>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="mail-line" size={22} />
              <Text style={typography.heading}>CHECK YOUR EMAIL</Text>
            </View>
            <Text style={[typography.bodySoft, { marginTop: 12 }]}>
              We sent a confirmation link to{' '}
              <Text style={[typography.body, { color: colors.ink }]}>{email.trim()}</Text>. Confirm
              your address, then log in.
            </Text>
            <Button
              label="Back to login"
              variant="secondary"
              icon="arrow-left-line"
              onPress={() => router.replace('/(auth)/login')}
              style={{ marginTop: 20 }}
            />
          </Card>
        ) : (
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
              placeholder="At least 6 characters"
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete="new-password"
              textContentType="newPassword"
              containerStyle={{ marginTop: 16 }}
            />
            <Input
              label="Repeat password"
              icon="lock-line"
              placeholder="Type it again"
              value={confirm}
              onChangeText={setConfirm}
              secure
              autoComplete="new-password"
              textContentType="newPassword"
              containerStyle={{ marginTop: 16 }}
              error={error}
            />
            <Button
              label="Sign up"
              icon="arrow-right-line"
              loading={loading}
              onPress={handleSubmit}
              style={{ marginTop: 20 }}
            />
          </Card>
        )}

        <Pressable
          accessibilityRole="link"
          onPress={() => router.replace('/(auth)/login')}
          style={({ pressed }) => ({
            marginTop: 24,
            alignSelf: 'center',
            padding: 8,
            opacity: pressed ? 0.6 : 1,
          })}>
          <Text style={typography.caption}>
            ALREADY REGISTERED?{' '}
            <Text style={[typography.label, { color: colors.ink }]}>LOG IN</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
