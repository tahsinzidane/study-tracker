import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { supabase } from '@/lib/supabase';
import { dismissFocusTimerNotification } from '@/lib/notifications';

type AuthResult = { error: string | null };

type AuthContextValue = {
  /** Current Supabase session, or null when signed out. */
  session: Session | null;
  /** True until the persisted session has been read from disk. */
  initializing: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult & { emailConfirmationRequired: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Turn Supabase auth errors into short, user-readable strings. */
function readableError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'Wrong email or password.';
  if (lower.includes('email not confirmed')) return 'Confirm your email first, then log in.';
  if (lower.includes('already registered')) return 'That email is already registered.';
  if (lower.includes('password should be at least')) return 'Password must be at least 6 characters.';
  if (lower.includes('rate limit') || lower.includes('too many')) return 'Too many attempts. Try again later.';
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let mounted = true;

    // 1. Read the persisted session from AsyncStorage.
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setInitializing(false);
    });

    // 2. Keep state in sync with every auth event (sign in/out, token refresh).
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setInitializing(false);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error ? readableError(error.message) : null };
  }, []);

  const signUp = useCallback(
    async (email: string, password: string): Promise<AuthResult & { emailConfirmationRequired: boolean }> => {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) return { error: readableError(error.message), emailConfirmationRequired: false };
      // When email confirmation is disabled, Supabase returns a session immediately.
      return { error: null, emailConfirmationRequired: !data.session };
    },
    [],
  );

  const signOut = useCallback(async () => {
    // Best-effort: don't leave the ongoing focus notification behind after
    // signing out. The helper catches its own native errors.
    await dismissFocusTimerNotification();
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ session, initializing, signIn, signUp, signOut }),
    [session, initializing, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
