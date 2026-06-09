import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'spaceai_api_keys';

export interface StoredApiKeys {
  geminiApiKey: string;
  groqApiKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

const EMPTY_KEYS: StoredApiKeys = {
  geminiApiKey: '',
  groqApiKey: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
};

export async function loadStoredKeys(): Promise<StoredApiKeys> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_KEYS;
    return { ...EMPTY_KEYS, ...JSON.parse(raw) };
  } catch {
    return EMPTY_KEYS;
  }
}

export async function saveStoredKeys(keys: StoredApiKeys): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

export async function clearStoredKeys(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
