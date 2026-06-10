import { useState, useEffect } from 'react';
import { X, Save, User as UserIcon, LogOut, Key } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import './SettingsModal.css';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { user, isGuest, signOut } = useAuth();
  const { config, isGeminiReady, isGroqReady, isOpenRouterReady, isSupabaseReady, updateConfig } = useConfig();

  const [geminiKey, setGeminiKey] = useState(config.geminiApiKey);
  const [groqKey, setGroqKey] = useState(config.groqApiKey);
  const [openRouterKey, setOpenRouterKey] = useState(config.openRouterApiKey);
  const [supabaseUrl, setSupabaseUrl] = useState(config.supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(config.supabaseAnonKey);
  
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'success' | 'error'>('success');

  useEffect(() => {
    if (isOpen) {
      setGeminiKey(config.geminiApiKey);
      setGroqKey(config.groqApiKey);
      setOpenRouterKey(config.openRouterApiKey);
      setSupabaseUrl(config.supabaseUrl);
      setSupabaseAnonKey(config.supabaseAnonKey);
      setStatus('');
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const showStatus = (msg: string, type: 'success' | 'error') => {
    setStatus(msg);
    setStatusType(type);
    if (type === 'success') {
      setTimeout(() => setStatus(''), 4000);
    }
  };

  const handleSave = () => {
    setSaving(true);
    setStatus('');

    const sUrl = supabaseUrl.trim();
    const sKey = supabaseAnonKey.trim();

    if (sKey && (sKey.startsWith('sb_secret_') || sKey.includes('service_role'))) {
      showStatus('That is a SECRET key! Use the anon PUBLIC key from Supabase.', 'error');
      setSaving(false);
      return;
    }

    if (sUrl && !sUrl.startsWith('https://')) {
      showStatus('Supabase URL must start with https://', 'error');
      setSaving(false);
      return;
    }

    updateConfig({
      geminiApiKey: geminiKey.trim(),
      groqApiKey: groqKey.trim(),
      openRouterApiKey: openRouterKey.trim(),
      supabaseUrl: sUrl,
      supabaseAnonKey: sKey,
    });

    showStatus('Settings saved successfully.', 'success');
    setSaving(false);
  };

  const handleSignOut = async () => {
    await signOut();
    onClose();
  };

  return (
    <div className="settings-overlay animate-fade-in">
      <div className="settings-modal animate-slide-in-up">
        {/* Header */}
        <div className="settings-header">
          <h2 className="settings-title">Settings</h2>
          <button className="settings-close" onClick={onClose} aria-label="Close settings">
            <X size={20} />
          </button>
        </div>

        <div className="settings-content">
          {/* Account Section */}
          <div className="settings-section">
            <h3 className="settings-section-title">Account</h3>
            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-left">
                  <div className="settings-icon-container">
                    <UserIcon size={18} />
                  </div>
                  <span className="settings-text-primary">
                    {isGuest ? 'Guest (Local Session)' : user?.email || 'Unknown User'}
                  </span>
                </div>
                <button className="settings-logout-btn" onClick={handleSignOut}>
                  <LogOut size={16} />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </div>

          {/* API Keys Section */}
          <div className="settings-section">
            <h3 className="settings-section-title">API Keys</h3>
            <p className="settings-hint">
              Keys are stored securely in your browser's local storage.
            </p>

            <div className="settings-card">
              {/* Gemini */}
              <div className="settings-input-group">
                <div className="settings-label-row">
                  <label>Gemini API Key</label>
                  <span className={`settings-badge ${isGeminiReady ? 'settings-badge--active' : 'settings-badge--inactive'}`}>
                    {isGeminiReady ? 'Ready' : 'Missing'}
                  </span>
                </div>
                <input
                  type="password"
                  className="glass-input"
                  placeholder="AIza..."
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  autoComplete="off"
                />
              </div>

              {/* Groq */}
              <div className="settings-input-group">
                <div className="settings-label-row">
                  <label>Groq API Key (Llama 3)</label>
                  <span className={`settings-badge ${isGroqReady ? 'settings-badge--active' : 'settings-badge--inactive'}`}>
                    {isGroqReady ? 'Ready' : 'Missing'}
                  </span>
                </div>
                <input
                  type="password"
                  className="glass-input"
                  placeholder="gsk_..."
                  value={groqKey}
                  onChange={(e) => setGroqKey(e.target.value)}
                  autoComplete="off"
                />
              </div>

              {/* OpenRouter */}
              <div className="settings-input-group">
                <div className="settings-label-row">
                  <label>OpenRouter API Key (Free Models)</label>
                  <span className={`settings-badge ${isOpenRouterReady ? 'settings-badge--active' : 'settings-badge--inactive'}`}>
                    {isOpenRouterReady ? 'Ready' : 'Missing'}
                  </span>
                </div>
                <input
                  type="password"
                  className="glass-input"
                  placeholder="sk-or-v1-..."
                  value={openRouterKey}
                  onChange={(e) => setOpenRouterKey(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          {/* Database Section */}
          <div className="settings-section">
            <h3 className="settings-section-title">Database (Optional)</h3>
            <p className="settings-hint">
              Configure Supabase to sync your chat history across devices.
            </p>

            <div className="settings-card">
              <div className="settings-input-group">
                <div className="settings-label-row">
                  <label>Supabase URL</label>
                  <span className={`settings-badge ${isSupabaseReady ? 'settings-badge--active' : 'settings-badge--inactive'}`}>
                    {isSupabaseReady ? 'Ready' : 'Optional'}
                  </span>
                </div>
                <input
                  type="url"
                  className="glass-input"
                  placeholder="https://xxx.supabase.co"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                />
              </div>

              <div className="settings-input-group">
                <label className="settings-label">Supabase Anon Key</label>
                <input
                  type="password"
                  className="glass-input"
                  placeholder="anon public key"
                  value={supabaseAnonKey}
                  onChange={(e) => setSupabaseAnonKey(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          {status && (
            <div className={`settings-status settings-status--${statusType} animate-fade-in`}>
              {status}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="settings-footer">
          <button className="btn-primary settings-save-btn" onClick={handleSave} disabled={saving}>
            <Save size={18} />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
