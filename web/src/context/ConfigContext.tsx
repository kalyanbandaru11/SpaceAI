import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { loadConfig, saveConfig, isGeminiConfigured, isGroqConfigured, isOpenRouterConfigured, isAnyAiConfigured, isSupabaseConfigured, type StoredConfig } from '../services/config';
import { refreshClient } from '../services/supabase';

interface ConfigContextValue {
  config: StoredConfig;
  isLoading: boolean;
  isGeminiReady: boolean;
  isGroqReady: boolean;
  isOpenRouterReady: boolean;
  isAiReady: boolean;
  isSupabaseReady: boolean;
  updateConfig: (cfg: StoredConfig) => void;
}

const ConfigContext = createContext<ConfigContextValue>({
  config: { geminiApiKey: '', groqApiKey: '', openRouterApiKey: '', supabaseUrl: '', supabaseAnonKey: '' },
  isLoading: true,
  isGeminiReady: false,
  isGroqReady: false,
  isOpenRouterReady: false,
  isAiReady: false,
  isSupabaseReady: false,
  updateConfig: () => {},
});

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<StoredConfig>(() => loadConfig());
  const [isLoading, setIsLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setConfig(loadConfig());
    setIsLoading(false);
  }, []);

  const updateConfig = useCallback((cfg: StoredConfig) => {
    saveConfig(cfg);
    refreshClient();
    setConfig(cfg);
    setTick(n => n + 1);
  }, []);

  const value = useMemo(() => ({
    config,
    isLoading,
    isGeminiReady: isGeminiConfigured(config),
    isGroqReady: isGroqConfigured(config),
    isOpenRouterReady: isOpenRouterConfigured(config),
    isAiReady: isAnyAiConfigured(config),
    isSupabaseReady: isSupabaseConfigured(config),
    updateConfig,
  }), [config, isLoading, updateConfig, tick]);

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export const useConfig = () => useContext(ConfigContext);
