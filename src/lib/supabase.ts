import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase configuration. Copy `.env.example` to `.env` and set ' +
      'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart the dev server.',
  );
}

/**
 * AsyncStorage backed storage with an SSR guard: during web server rendering
 * there is no `window`/`localStorage`, so session reads resolve to null on the
 * server (the client re-reads the real storage after hydration).
 */
const authStorage: SupportedStorage = {
  getItem: (key) => (typeof window === 'undefined' ? Promise.resolve(null) : AsyncStorage.getItem(key)),
  setItem: (key, value) =>
    typeof window === 'undefined' ? Promise.resolve() : AsyncStorage.setItem(key, value),
  removeItem: (key) => (typeof window === 'undefined' ? Promise.resolve() : AsyncStorage.removeItem(key)),
};

/**
 * Supabase client with on-device session persistence.
 *
 * Sessions (access + refresh tokens) are stored in AsyncStorage — the
 * storage recommended by Supabase for React Native. The app sandbox keeps
 * this storage private to the installed app.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: authStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
