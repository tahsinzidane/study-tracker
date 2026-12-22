import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { UpdatePromptModal } from '@/components';
import { initNotifications } from '@/lib/notifications';
import { checkForOtaUpdate, checkForUpdateInBackground, reloadApp } from '@/lib/updates';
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

  // OTA (manual strategy): `checkAutomatically: "NEVER"` in app.json, so we
  // check + download from JS after startup/foreground and only *observe*
  // the pending state here to offer a restart prompt.
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const [dismissedUpdateId, setDismissedUpdateId] = useState<string | null>(null);
  const pendingUpdateId = downloadedUpdate?.updateId ?? null;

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

  // OTA: one delayed check after startup settles (never mid-session), then
  // again whenever the app returns to the foreground. Fire-and-forget — the
  // helpers never throw, are de-duped/cooldown-guarded, and no-op in dev/on
  // web/when disabled. A downloaded update only applies on restart/cold start.
  useEffect(() => {
    if (!ready) return;
    const startupTimer = setTimeout(() => {
      void checkForOtaUpdate();
    }, 1500);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkForUpdateInBackground();
    });
    return () => {
      clearTimeout(startupTimer);
      subscription.remove();
    };
  }, [ready]);

  // Block 3: foreground handler + Android channel (no-op on web), and
  // tapping a routine reminder opens the Todos screen.
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    void initNotifications();

    const redirect = (notification: Notifications.Notification) => {
      const data = notification.request.content.data as
        | { routineId?: string; url?: string; focusTimer?: boolean }
        | undefined;
      if (data?.routineId) router.push('/(tabs)/todos');
      else if (data?.focusTimer) router.push({ pathname: '/(tabs)', params: { focus: '1' } });
      else if (typeof data?.url === 'string') router.push(data.url as never);
    };
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      redirect(response.notification);
      Notifications.clearLastNotificationResponse();
    });
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response?.notification) {
          redirect(response.notification);
          Notifications.clearLastNotificationResponse();
        }
      })
      .catch(() => undefined);

    return () => subscription.remove();
  }, [ready, router]);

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
        <Text style={typography.title}>NERD</Text>
      </View>
    );
  }

  return (
    <>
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

      {/* OTA: a downloaded update waits here until the user chooses to
          restart (or the next cold start applies it natively). Dismissing
          remembers this update's ID so the prompt doesn't nag this session. */}
      <UpdatePromptModal
        visible={isUpdatePending && pendingUpdateId !== dismissedUpdateId}
        onRestart={reloadApp}
        onDismiss={() => setDismissedUpdateId(pendingUpdateId)}
      />
    </>
  );
}
