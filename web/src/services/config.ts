const STORAGE_KEY = 'spaceai_config';

export interface StoredConfig {
  geminiApiKey: string;
  groqApiKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

const EMPTY: StoredConfig = {
  geminiApiKey: '',
  groqApiKey: '',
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
    supabaseUrl: getEnv('EXPO_PUBLIC_SUPABASE_URL') || getEnv('VITE_SUPABASE_URL'),
    supabaseAnonKey: getEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY') || getEnv('VITE_SUPABASE_ANON_KEY'),
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return envFallback;
    return { ...envFallback, ...JSON.parse(raw) };
  } catch {
    return envFallback;
  }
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

export function isAnyAiConfigured(cfg?: StoredConfig): boolean {
  return isGeminiConfigured(cfg) || isGroqConfigured(cfg);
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
