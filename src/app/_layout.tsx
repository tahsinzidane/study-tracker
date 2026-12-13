import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { colors, typography } from '@/theme';

// Keep the native splash visible until fonts + the session are resolved.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceMono_400Regular,
    SpaceMono_700Bold,
    // Remix Icon TTF shipped in the `remixicon` npm package.
    remixicon: require('remixicon/fonts/remixicon.ttf'),
  });

  const fontsReady = fontsLoaded || !!fontError;

  return (
    <AuthProvider>
      <RootNavigator fontsReady={fontsReady} />
    </AuthProvider>
  );
}

/**
 * Auth-aware navigator:
 * - holds the splash until fonts are loaded and the persisted session is read,
 * - redirects unauthenticated users to Login,
 * - redirects authenticated users out of the auth group.
 */
function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, initializing } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const ready = fontsReady && !initializing;
  const inAuthGroup = segments[0] === '(auth)';

  useEffect(() => {
    if (!ready) return;
    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [ready, session, inAuthGroup, router]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) {
    // On devices the native splash covers this; on web it's the first paint.
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.paper,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={typography.title}>STUDY TRACKER</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
