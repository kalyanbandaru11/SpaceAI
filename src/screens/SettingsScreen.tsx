import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import { LogOut, Key, User as UserIcon, ChevronLeft } from 'lucide-react-native';

export default function SettingsScreen({ navigation }: any) {
  const { user, isGuest, signOut } = useAuth();
  const { keys, isGeminiReady, isGroqReady, isSupabaseReady, saveKeys } = useConfig();

  const [geminiKey, setGeminiKey] = useState(keys.geminiApiKey);
  const [groqKey, setGroqKey] = useState(keys.groqApiKey);
  const [supabaseUrl, setSupabaseUrl] = useState(keys.supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(keys.supabaseAnonKey);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    setGeminiKey(keys.geminiApiKey);
    setGroqKey(keys.groqApiKey);
    setSupabaseUrl(keys.supabaseUrl);
    setSupabaseAnonKey(keys.supabaseAnonKey);
  }, [keys]);

  const isSecretSupabaseKey = (key: string) =>
    key.startsWith('sb_secret_') ||
    key.includes('service_role') ||
    (key.startsWith('eyJ') && key.length > 200 && key.includes('service_role'));

  const handleSave = async () => {
    setSaving(true);
    setStatus('');

    if (supabaseAnonKey.trim() && isSecretSupabaseKey(supabaseAnonKey.trim())) {
      setStatus(
        'That is a SECRET key — do not use it in the app. In Supabase go to Project Settings → API and copy the anon PUBLIC key instead.'
      );
      setSaving(false);
      return;
    }

    if (supabaseUrl.trim() && !supabaseUrl.trim().startsWith('https://')) {
      setStatus('Supabase URL must start with https:// (e.g. https://abcdefgh.supabase.co)');
      setSaving(false);
      return;
    }

    try {
      await saveKeys({
        geminiApiKey: geminiKey.trim(),
        groqApiKey: groqKey.trim(),
        supabaseUrl: supabaseUrl.trim(),
        supabaseAnonKey: supabaseAnonKey.trim(),
      });
      setStatus(
        supabaseUrl.trim() && supabaseAnonKey.trim()
          ? 'Keys saved! Log out, then Sign Up to create your account.'
          : 'Keys saved! Go back to chat and send a message.'
      );
    } catch {
      setStatus('Failed to save keys. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.iconContainer}>
                  <UserIcon size={20} color="#3b82f6" />
                </View>
                <Text style={styles.rowText}>
                  {isGuest ? 'Guest (local session)' : user?.email || 'Unknown User'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>API Keys</Text>
          <Text style={styles.sectionHint}>
            Paste your keys here — no .env file needed.{'\n'}
            Gemini: aistudio.google.com/apikey{'\n'}
            Supabase: supabase.com → Project Settings → API
          </Text>

          <View style={styles.card}>
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <Text style={styles.inputLabel}>Gemini API Key</Text>
                <View style={[styles.statusBadge, isGeminiReady ? styles.statusActive : styles.statusInactive]}>
                  <Text style={styles.statusText}>{isGeminiReady ? 'Ready' : 'Missing'}</Text>
                </View>
              </View>
              <TextInput
                style={styles.input}
                placeholder="AIza..."
                placeholderTextColor="#64748b"
                value={geminiKey}
                onChangeText={setGeminiKey}
                autoCapitalize="none"
                secureTextEntry
              />
            </View>

            <View style={[styles.inputGroup, styles.borderTop]}>
              <View style={styles.inputLabelRow}>
                <Text style={styles.inputLabel}>Groq API Key (Llama 3)</Text>
                <View style={[styles.statusBadge, isGroqReady ? styles.statusActive : styles.statusInactive]}>
                  <Text style={styles.statusText}>{isGroqReady ? 'Ready' : 'Missing'}</Text>
                </View>
              </View>
              <TextInput
                style={styles.input}
                placeholder="gsk_..."
                placeholderTextColor="#64748b"
                value={groqKey}
                onChangeText={setGroqKey}
                autoCapitalize="none"
                secureTextEntry
              />
            </View>

            <View style={[styles.inputGroup, styles.borderTop]}>
              <View style={styles.inputLabelRow}>
                <Text style={styles.inputLabel}>Supabase URL</Text>
                <View style={[styles.statusBadge, isSupabaseReady ? styles.statusActive : styles.statusInactive]}>
                  <Text style={styles.statusText}>{isSupabaseReady ? 'Ready' : 'Optional'}</Text>
                </View>
              </View>
              <TextInput
                style={styles.input}
                placeholder="https://xxx.supabase.co"
                placeholderTextColor="#64748b"
                value={supabaseUrl}
                onChangeText={setSupabaseUrl}
                autoCapitalize="none"
              />
            </View>

            <View style={[styles.inputGroup, styles.borderTop]}>
              <Text style={styles.inputLabel}>Supabase Anon Key</Text>
              <TextInput
                style={styles.input}
                placeholder="anon public key (NOT sb_secret_...)"
                placeholderTextColor="#64748b"
                value={supabaseAnonKey}
                onChangeText={setSupabaseAnonKey}
                autoCapitalize="none"
                secureTextEntry
              />
              <Text style={styles.fieldHint}>
                Use the anon / publishable key only. Never paste sb_secret_ keys here.
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.85 }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>Save Keys</Text>
            )}
          </Pressable>

          {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
          <LogOut size={20} color="#ef4444" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  placeholder: {
    width: 40,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 4,
    letterSpacing: 1,
  },
  sectionHint: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
    marginLeft: 4,
  },
  card: {
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rowText: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '500',
  },
  inputGroup: {
    padding: 16,
  },
  borderTop: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  inputLabel: {
    color: '#e2e8f0',
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  statusInactive: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
    cursor: 'pointer',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  statusMessage: {
    color: '#34d399',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 20,
  },
  fieldHint: {
    color: '#64748b',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 8,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    padding: 16,
    borderRadius: 16,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  logoutText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});
