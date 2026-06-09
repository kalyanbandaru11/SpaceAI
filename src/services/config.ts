import { StoredApiKeys } from './apiKeyStore';

const PLACEHOLDER = 'YOUR_';
const PLACEHOLDER_SUPABASE_URL = 'https://placeholder.supabase.co';

const envConfig = {
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || PLACEHOLDER_SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || `${PLACEHOLDER}SUPABASE_ANON_KEY`,
  GEMINI_API_KEY: process.env.EXPO_PUBLIC_GEMINI_API_KEY || `${PLACEHOLDER}GEMINI_API_KEY`,
  GROQ_API_KEY: process.env.EXPO_PUBLIC_GROQ_API_KEY || `${PLACEHOLDER}GROQ_API_KEY`,
};

let runtimeKeys: StoredApiKeys = {
  geminiApiKey: '',
  groqApiKey: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
};

export function setRuntimeKeys(keys: StoredApiKeys) {
  runtimeKeys = keys;
}

export function getConfig() {
  return {
    SUPABASE_URL: runtimeKeys.supabaseUrl || envConfig.SUPABASE_URL,
    SUPABASE_ANON_KEY: runtimeKeys.supabaseAnonKey || envConfig.SUPABASE_ANON_KEY,
    GEMINI_API_KEY: runtimeKeys.geminiApiKey || envConfig.GEMINI_API_KEY,
    GROQ_API_KEY: runtimeKeys.groqApiKey || envConfig.GROQ_API_KEY,
  };
}

/** @deprecated Use getConfig() for runtime-aware values */
export const config = getConfig();

export const isConfigured = (value: string) => {
  const v = value?.trim();
  if (!v) return false;
  if (v.startsWith(PLACEHOLDER)) return false;
  if (v.startsWith('sb_secret_')) return false;
  return true;
};

export const isSupabaseConfigured = () => {
  const cfg = getConfig();
  return cfg.SUPABASE_URL !== PLACEHOLDER_SUPABASE_URL && isConfigured(cfg.SUPABASE_ANON_KEY);
};

export const isGeminiConfigured = () => isConfigured(getConfig().GEMINI_API_KEY);
export const isGroqConfigured = () => isConfigured(getConfig().GROQ_API_KEY);
export const isAnyAiConfigured = () => isGeminiConfigured() || isGroqConfigured();

export const SETUP_HINT =
  'Open the sidebar → Settings, paste your API keys, and tap Save Keys.';
