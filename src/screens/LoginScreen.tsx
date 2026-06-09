import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { getSupabase, testSupabaseConnection } from '../services/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import { Mail, Lock } from 'lucide-react-native';

export default function LoginScreen() {
  const { signInAsGuest } = useAuth();
  const { isSupabaseReady } = useConfig();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusType, setStatusType] = useState<'error' | 'success' | 'info'>('info');

  const showStatus = (message: string, type: 'error' | 'success' | 'info') => {
    setStatusMessage(message);
    setStatusType(type);
  };

  async function runAuth(action: 'signIn' | 'signUp') {
    if (!isSupabaseReady) {
      showStatus('Add your Supabase URL and publishable key in Settings first.', 'error');
      return;
    }

    setLoading(true);
    setStatusMessage('');

    const connection = await testSupabaseConnection();
    if (!connection.ok) {
      showStatus(connection.message, 'error');
      setLoading(false);
      return;
    }

    const supabase = getSupabase();

    try {
      if (action === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          showStatus(
            error.message === 'Failed to fetch'
              ? 'Network error — check Supabase URL in Settings and that your project is not paused.'
              : error.message,
            'error'
          );
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });

        if (error) {
          showStatus(
            error.message === 'Failed to fetch'
              ? 'Network error — check Supabase URL in Settings and that your project is not paused.'
              : error.message,
            'error'
          );
        } else if (data?.session) {
          showStatus('Account created. Signing you in...', 'success');
        } else {
          showStatus('Check your inbox to verify your email.', 'success');
        }
      }
    } catch {
      showStatus(
        'Could not reach Supabase. In Supabase dashboard: Settings → General → copy API URL exactly. Restore project if paused.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }

  async function signInWithEmail() {
    await runAuth('signIn');
  }

  async function signUpWithEmail() {
    await runAuth('signUp');
  }

  const handleAuth = () => {
    if (!email.trim() || !password.trim()) {
      showStatus('Please enter both email and password.', 'error');
      return;
    }
    isSignUp ? signUpWithEmail() : signInWithEmail();
  };

  const handleGuest = () => {
    signInAsGuest();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.glassCard}>
          <Text style={styles.title}>SpaceAi</Text>
          <Text style={styles.subtitle}>
            {isSignUp ? 'Create an account' : 'Welcome back'}
          </Text>

          {!isSupabaseReady && (
            <View style={styles.configBanner}>
              <Text style={styles.configBannerText}>
                To save chats to your account: open Settings → paste Supabase URL + anon key → Save Keys → come back here and Sign Up.
              </Text>
            </View>
          )}

          {statusMessage ? (
            <View
              style={[
                styles.statusBanner,
                statusType === 'error' && styles.statusError,
                statusType === 'success' && styles.statusSuccess,
                statusType === 'info' && styles.statusInfo,
              ]}
            >
              <Text style={styles.statusText}>{statusMessage}</Text>
            </View>
          ) : null}

          <View style={styles.inputContainer}>
            <Mail color="#a0a0a0" size={20} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#a0a0a0"
              onChangeText={setEmail}
              value={email}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>

          <View style={styles.inputContainer}>
            <Lock color="#a0a0a0" size={20} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="#a0a0a0"
              onChangeText={setPassword}
              value={password}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
            />
          </View>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>{isSignUp ? 'Sign Up' : 'Sign In'}</Text>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.toggleButton, pressed && styles.buttonPressed]}
            onPress={() => {
              setIsSignUp(!isSignUp);
              setStatusMessage('');
            }}
          >
            <Text style={styles.toggleButtonText}>
              {isSignUp
                ? 'Already have an account? Sign In'
                : "Don't have an account? Sign Up"}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.guestButton, pressed && styles.buttonPressed]}
            onPress={handleGuest}
          >
            <Text style={styles.guestButtonText}>Continue as Guest</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  glassCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    borderRadius: 24,
    padding: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#94a3b8',
    marginBottom: 20,
    textAlign: 'center',
  },
  configBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  configBannerText: {
    color: '#fbbf24',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  statusBanner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
  },
  statusError: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  statusSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statusInfo: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  statusText: {
    color: '#f8fafc',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 12,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  icon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: 50,
    color: '#fff',
    fontSize: 16,
  },
  button: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    cursor: 'pointer',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  toggleButton: {
    marginTop: 20,
    alignItems: 'center',
    padding: 8,
    cursor: 'pointer',
  },
  toggleButtonText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  guestButton: {
    marginTop: 12,
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    cursor: 'pointer',
  },
  guestButtonText: {
    color: '#e2e8f0',
    fontSize: 15,
    fontWeight: '600',
  },
});
