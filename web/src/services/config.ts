const STORAGE_KEY = 'spaceai_config';

export interface StoredConfig {
  geminiApiKey: string;
  groqApiKey: string;
  openRouterApiKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

const EMPTY: StoredConfig = {
  geminiApiKey: '',
  groqApiKey: '',
  openRouterApiKey: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
};

export function loadConfig(): StoredConfig {
  const getEnv = (key: string) => {
    try {
      if (typeof process !== 'undefined' && process.env) {
        return process.env[key] || '';
      }
      if (typeof import.meta !== 'undefined' && import.meta.env) {
        return (import.meta.env[key] as string) || '';
      }
    } catch {
      return '';
    }
    return '';
  };

  const envFallback: StoredConfig = {
    geminiApiKey: getEnv('EXPO_PUBLIC_GEMINI_API_KEY') || getEnv('VITE_GEMINI_API_KEY'),
    groqApiKey: getEnv('EXPO_PUBLIC_GROQ_API_KEY') || getEnv('VITE_GROQ_API_KEY'),
    openRouterApiKey: getEnv('VITE_OPENROUTER_API_KEY'),
    supabaseUrl: getEnv('EXPO_PUBLIC_SUPABASE_URL') || getEnv('VITE_SUPABASE_URL'),
    supabaseAnonKey: getEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY') || getEnv('VITE_SUPABASE_ANON_KEY'),
  };
  let finalConfig = envFallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      finalConfig = { ...envFallback, ...JSON.parse(raw) };
    }
  } catch (e) {
    // Ignore JSON parse errors
  }

  // Sanitize Supabase URL to prevent "Invalid path specified" errors
  if (finalConfig.supabaseUrl) {
    finalConfig.supabaseUrl = finalConfig.supabaseUrl
      .trim()
      .replace(/\/+$/, '') // Remove trailing slashes
      .replace(/\/(rest|auth)\/v1\/?$/, ''); // Remove /rest/v1 or /auth/v1 if included
  }
  if (finalConfig.supabaseAnonKey) {
    finalConfig.supabaseAnonKey = finalConfig.supabaseAnonKey.trim();
  }

  return finalConfig;
}

export function saveConfig(cfg: StoredConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

export function isConfigured(value: string): boolean {
  const v = value?.trim();
  if (!v) return false;
  if (v.startsWith('YOUR_')) return false;
  return true;
}

export function isGeminiConfigured(cfg?: StoredConfig): boolean {
  const c = cfg ?? loadConfig();
  return isConfigured(c.geminiApiKey);
}

export function isGroqConfigured(cfg?: StoredConfig): boolean {
  const c = cfg ?? loadConfig();
  return isConfigured(c.groqApiKey);
}

export function isOpenRouterConfigured(cfg?: StoredConfig): boolean {
  const c = cfg ?? loadConfig();
  return isConfigured(c.openRouterApiKey);
}

export function isAnyAiConfigured(cfg?: StoredConfig): boolean {
  return isGeminiConfigured(cfg) || isGroqConfigured(cfg) || isOpenRouterConfigured(cfg);
}

export function isSupabaseConfigured(cfg?: StoredConfig): boolean {
  const c = cfg ?? loadConfig();
  return (
    c.supabaseUrl.startsWith('https://') &&
    c.supabaseUrl.includes('.supabase.co') &&
    isConfigured(c.supabaseAnonKey) &&
    !c.supabaseAnonKey.startsWith('sb_secret_')
  );
}
