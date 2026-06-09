import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { getConfig } from './config';

const storage =
  Platform.OS === 'web'
    ? {
        getItem: (key: string) => Promise.resolve(localStorage.getItem(key)),
        setItem: (key: string, value: string) => {
          localStorage.setItem(key, value);
          return Promise.resolve();
        },
        removeItem: (key: string) => {
          localStorage.removeItem(key);
          return Promise.resolve();
        },
      }
    : AsyncStorage;

let client: SupabaseClient | null = null;

function createSupabaseClient() {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getConfig();
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  });
}

/** Always use this — picks up the latest URL/key from Settings. */
export function getSupabase() {
  client = createSupabaseClient();
  return client;
}

/** @deprecated Use getSupabase() */
export let supabase = getSupabase();

export function refreshSupabaseClient() {
  client = createSupabaseClient();
  supabase = client;
  return client;
}

export async function testSupabaseConnection(): Promise<{ ok: boolean; message: string }> {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getConfig();

  if (!SUPABASE_URL.startsWith('https://') || !SUPABASE_URL.includes('.supabase.co')) {
    return {
      ok: false,
      message: 'Invalid Supabase URL. It should look like https://abcdefgh.supabase.co',
    };
  }

  if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.startsWith('sb_secret_')) {
    return {
      ok: false,
      message: 'Use your publishable/anon key in Settings, not the secret key.',
    };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });

    if (!res.ok) {
      return {
        ok: false,
        message: `Supabase returned ${res.status}. Check if your project is paused in the dashboard.`,
      };
    }

    return { ok: true, message: `Connected to ${SUPABASE_URL}` };
  } catch {
    return {
      ok: false,
      message: `Cannot reach ${SUPABASE_URL}. Copy the exact URL from Supabase → Settings → General → API URL. If the project is paused, click Restore in the dashboard.`,
    };
  }
}
