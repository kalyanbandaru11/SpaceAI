import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { getSupabase } from '../services/supabaseClient';
import { useConfig } from './ConfigContext';

interface AuthContextProps {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isGuest: boolean;
  signInAsGuest: () => void;
  signOut: () => Promise<void>;
}

const GUEST_USER = {
  id: 'guest-local',
  email: 'guest@spaceai.local',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: new Date().toISOString(),
} as User;

const AuthContext = createContext<AuthContextProps>({
  session: null,
  user: null,
  isLoading: true,
  isGuest: false,
  signInAsGuest: () => {},
  signOut: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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

    const supabase = getSupabase();

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
      })
      .catch((error) => {
        console.error('Failed to restore session:', error);
      })
      .finally(() => {
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsGuest(false);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [isSupabaseReady, configLoading]);

  const signInAsGuest = () => {
    setIsGuest(true);
    setUser(GUEST_USER);
    setSession(null);
    setIsLoading(false);
  };

  const signOut = async () => {
    if (isGuest) {
      setIsGuest(false);
      setUser(null);
      return;
    }

    if (isSupabaseReady) {
      await getSupabase().auth.signOut();
    }
    setSession(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ session, user, isLoading: isLoading || configLoading, isGuest, signInAsGuest, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
