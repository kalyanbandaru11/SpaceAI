import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSession, onAuthChange, signOut as supaSignOut } from '../services/supabase';
import { useConfig } from './ConfigContext';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isGuest: boolean;
  signInAsGuest: () => void;
  signOut: () => Promise<void>;
}

const GUEST_USER: User = {
  id: 'guest-local',
  email: 'guest@spaceai.local',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: new Date().toISOString(),
} as User;

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  isLoading: true,
  isGuest: false,
  signInAsGuest: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isSupabaseReady, isLoading: configLoading } = useConfig();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    if (configLoading) return;
    if (!isSupabaseReady) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    getSession()
      .then(({ session, user }) => {
        setSession(session);
        setUser(user);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));

    const unsub = onAuthChange((session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsGuest(false);
      setIsLoading(false);
    });

    return unsub;
  }, [isSupabaseReady, configLoading]);

  const signInAsGuest = useCallback(() => {
    setIsGuest(true);
    setUser(GUEST_USER);
    setSession(null);
    setIsLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    if (isGuest) {
      setIsGuest(false);
      setUser(null);
      return;
    }
    if (isSupabaseReady) {
      await supaSignOut();
    }
    setSession(null);
    setUser(null);
  }, [isGuest, isSupabaseReady]);

  return (
    <AuthContext.Provider
      value={{ session, user, isLoading: isLoading || configLoading, isGuest, signInAsGuest, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
