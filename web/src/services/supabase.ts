import { createClient, type SupabaseClient, type Session, type User } from '@supabase/supabase-js';
import { loadConfig, isSupabaseConfigured } from './config';
import type { ModelType, Role } from './aiService';

// ─── Types ────────────────────────────────────────────────────
export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model_used: ModelType;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: Role;
  content: string;
  created_at: string;
}

// ─── Supabase Client ──────────────────────────────────────────
let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  const cfg = loadConfig();
  if (
    !client ||
    (client as any).__spaceai_url !== cfg.supabaseUrl
  ) {
    client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
    (client as any).__spaceai_url = cfg.supabaseUrl;
  }
  return client;
}

export function refreshClient() {
  client = null;
}

// ─── Auth ─────────────────────────────────────────────────────
export async function getSession(): Promise<{ session: Session | null; user: User | null }> {
  if (!isSupabaseConfigured()) return { session: null, user: null };
  const { data } = await getClient().auth.getSession();
  return { session: data.session, user: data.session?.user ?? null };
}

export function onAuthChange(cb: (session: Session | null) => void) {
  if (!isSupabaseConfigured()) return () => {};
  const { data: { subscription } } = getClient().auth.onAuthStateChange((_e, session) => cb(session));
  return () => subscription.unsubscribe();
}

export async function signInWithPassword(email: string, password: string) {
  return getClient().auth.signInWithPassword({ email, password });
}

export async function signUp(email: string, password: string) {
  return getClient().auth.signUp({ email, password });
}

export async function signOut() {
  return getClient().auth.signOut();
}

export async function resetPassword(email: string) {
  return getClient().auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + '/login',
  });
}

export async function verifyResetOtp(email: string, token: string) {
  return getClient().auth.verifyOtp({ email, token, type: 'recovery' });
}

export async function updatePassword(password: string) {
  return getClient().auth.updateUser({ password });
}

export async function testConnection(): Promise<{ ok: boolean; message: string }> {
  const cfg = loadConfig();
  if (!cfg.supabaseUrl.startsWith('https://') || !cfg.supabaseUrl.includes('.supabase.co')) {
    return { ok: false, message: 'Invalid Supabase URL. It should look like https://abcdefgh.supabase.co' };
  }
  if (!cfg.supabaseAnonKey || cfg.supabaseAnonKey.startsWith('sb_secret_')) {
    return { ok: false, message: 'Use the anon/publishable key, not the secret key.' };
  }
  try {
    const res = await fetch(`${cfg.supabaseUrl}/auth/v1/health`, {
      headers: { apikey: cfg.supabaseAnonKey },
    });
    if (!res.ok) return { ok: false, message: `Supabase returned ${res.status}. Is your project paused?` };
    return { ok: true, message: `Connected to ${cfg.supabaseUrl}` };
  } catch {
    return { ok: false, message: `Cannot reach ${cfg.supabaseUrl}. Check the URL and restore the project if paused.` };
  }
}

// ─── DB ───────────────────────────────────────────────────────
export const db = {
  async startConversation(userId: string, model: ModelType, title: string): Promise<Conversation> {
    const { data, error } = await getClient()
      .from('conversations')
      .insert([{ user_id: userId, title, model_used: model }])
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async loadConversations(userId: string): Promise<Conversation[]> {
    const { data, error } = await getClient()
      .from('conversations')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async loadMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data, error } = await getClient()
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async saveMessage(conversationId: string, userId: string, role: Role, content: string): Promise<ChatMessage> {
    const { data, error } = await getClient()
      .from('messages')
      .insert([{ conversation_id: conversationId, user_id: userId, role, content }])
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteConversation(conversationId: string): Promise<void> {
    // Step 1: Delete all messages belonging to this conversation first
    const { error: msgError } = await getClient()
      .from('messages')
      .delete()
      .eq('conversation_id', conversationId);
    if (msgError) {
      console.error('Failed to delete messages:', msgError);
      throw new Error('Failed to delete messages: ' + msgError.message);
    }

    // Step 2: Now delete the conversation itself
    const { error: convError } = await getClient()
      .from('conversations')
      .delete()
      .eq('id', conversationId);
    if (convError) {
      console.error('Failed to delete conversation:', convError);
      throw new Error('Failed to delete conversation: ' + convError.message);
    }
  },
};
