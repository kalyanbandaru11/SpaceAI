import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  loadStoredKeys,
  saveStoredKeys,
  StoredApiKeys,
} from '../services/apiKeyStore';
import {
  getConfig,
  isAnyAiConfigured,
  isGeminiConfigured,
  isGroqConfigured,
  isSupabaseConfigured,
  setRuntimeKeys,
} from '../services/config';
import { refreshSupabaseClient } from '../services/supabaseClient';

interface ConfigContextProps {
  keys: StoredApiKeys;
  isLoading: boolean;
  isGeminiReady: boolean;
  isGroqReady: boolean;
  isAiReady: boolean;
  isSupabaseReady: boolean;
  saveKeys: (keys: StoredApiKeys) => Promise<void>;
  refresh: () => Promise<void>;
}

const ConfigContext = createContext<ConfigContextProps>({
  keys: { geminiApiKey: '', groqApiKey: '', supabaseUrl: '', supabaseAnonKey: '' },
  isLoading: true,
  isGeminiReady: false,
  isGroqReady: false,
  isAiReady: false,
  isSupabaseReady: false,
  saveKeys: async () => {},
  refresh: async () => {},
});

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [keys, setKeys] = useState<StoredApiKeys>({
    geminiApiKey: '',
    groqApiKey: '',
    supabaseUrl: '',
    supabaseAnonKey: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(async () => {
    const stored = await loadStoredKeys();
    setRuntimeKeys(stored);
    setKeys(stored);
    setTick((n) => n + 1);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveKeys = useCallback(async (next: StoredApiKeys) => {
    await saveStoredKeys(next);
    setRuntimeKeys(next);
    refreshSupabaseClient();
    setKeys(next);
    setTick((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({
      keys,
      isLoading,
      isGeminiReady: isGeminiConfigured(),
      isGroqReady: isGroqConfigured(),
      isAiReady: isAnyAiConfigured(),
      isSupabaseReady: isSupabaseConfigured(),
      saveKeys,
      refresh,
    }),
    [keys, isLoading, saveKeys, refresh, tick]
  );

  // Ensure getConfig() is used after runtime keys are set
  void getConfig();

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
};

export const useConfig = () => useContext(ConfigContext);
