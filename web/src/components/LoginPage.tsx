import { useState, useRef, useEffect } from 'react';
import { Mail, Lock, ArrowRight, Rocket, Eye, EyeOff, ArrowLeft, CheckCircle2, ShieldCheck, Send } from 'lucide-react';
import { signInWithPassword, signUp as supaSignUp, testConnection, resetPassword, updatePassword } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import { motion, AnimatePresence } from 'motion/react';
import { createClient } from '@supabase/supabase-js';
import { loadConfig } from '../services/config';

type AuthMode = 'signin' | 'signup' | 'forgot_email' | 'forgot_sent' | 'reset_password' | 'reset_done';

export default function LoginPage() {
  const { signInAsGuest } = useAuth();
  const { isSupabaseReady } = useConfig();
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'error' | 'success' | 'info'>('info');

  // Frame-precise video loop
  useEffect(() => {
    let raf: number;
    const loopCheck = () => {
      const v = videoRef.current;
      if (v && v.duration && v.currentTime >= v.duration - 1.5) {
        v.currentTime = 0;
        v.play().catch(() => {});
      }
      raf = requestAnimationFrame(loopCheck);
    };
    raf = requestAnimationFrame(loopCheck);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Detect PASSWORD_RECOVERY event when user clicks the reset link in their email
  useEffect(() => {
    if (!isSupabaseReady) return;
    const cfg = loadConfig();
    const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, _session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset_password');
        setPassword('');
        setConfirmPassword('');
        showStatusMsg('You can now set your new password.', 'success');
      }
    });

    return () => subscription.unsubscribe();
  }, [isSupabaseReady]);

  // Also check URL hash on mount for recovery tokens
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes('type=recovery')) {
      setMode('reset_password');
      setPassword('');
      setConfirmPassword('');
      showStatusMsg('You can now set your new password.', 'success');
    }
  }, []);

  const showStatusMsg = (msg: string, type: 'error' | 'success' | 'info') => {
    setStatus(msg);
    setStatusType(type);
  };

  const clearStatus = () => setStatus('');

  const handleAuth = async () => {
    if (mode === 'signin' || mode === 'signup') {
      if (!email.trim()) return showStatusMsg('Please enter your email.', 'error');
      if (!password.trim()) return showStatusMsg('Please enter a password.', 'error');
      if (mode === 'signup' && password.length < 6) return showStatusMsg('Password must be at least 6 characters.', 'error');
    }
    if (mode === 'forgot_email' && !email.trim()) return showStatusMsg('Enter your email to receive a reset link.', 'error');
    if (mode === 'reset_password') {
      if (!password.trim()) return showStatusMsg('Enter your new password.', 'error');
      if (password.length < 6) return showStatusMsg('Password must be at least 6 characters.', 'error');
      if (password !== confirmPassword) return showStatusMsg('Passwords do not match.', 'error');
    }

    if (!isSupabaseReady) return showStatusMsg('Configure Supabase in Settings first.', 'error');

    setLoading(true);
    clearStatus();

    try {
      if (mode === 'signup') {
        const { data, error } = await supaSignUp(email, password);
        if (error) throw error;
        if (data?.session) {
          showStatusMsg('Account created! Signing you in...', 'success');
        } else {
          showStatusMsg('Check your inbox to verify your email before signing in.', 'success');
        }
      } else if (mode === 'signin') {
        const conn = await testConnection();
        if (!conn.ok) { showStatusMsg(conn.message, 'error'); setLoading(false); return; }
        const { error } = await signInWithPassword(email, password);
        if (error) throw error;
      } else if (mode === 'forgot_email') {
        const { error } = await resetPassword(email);
        if (error) throw error;
        setMode('forgot_sent');
      } else if (mode === 'reset_password') {
        const { error } = await updatePassword(password);
        if (error) throw error;
        setMode('reset_done');
      }
    } catch (error: any) {
      let msg = error.message || 'An unknown error occurred.';
      if (msg === 'Failed to fetch') {
        msg = 'Network error — check your Supabase project.';
      } else if (msg.toLowerCase().includes('rate') || msg.toLowerCase().includes('limit') || msg.toLowerCase().includes('sending recovery')) {
        msg = 'Email rate limit reached. Supabase free tier allows ~3 emails/hour. Please wait a few minutes and try again.';
      } else if (msg.toLowerCase().includes('user not found') || msg.toLowerCase().includes('no user')) {
        msg = 'No account found with this email. Check spelling or sign up.';
      }
      showStatusMsg(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleAuth();
  };

  const goToForgot = () => {
    clearStatus();
    setPassword('');
    setConfirmPassword('');
    setMode('forgot_email');
  };

  const goToSignIn = () => {
    clearStatus();
    setPassword('');
    setConfirmPassword('');
    setMode('signin');
  };

  const isForgotFlow = mode === 'forgot_email' || mode === 'forgot_sent' || mode === 'reset_password' || mode === 'reset_done';

  return (
    <div className="min-h-screen bg-[#0C0C0C] text-white flex items-center justify-center p-4">
      <div className="noise-overlay" />
      <div className="stars-bg" />

      <video 
        ref={videoRef}
        autoPlay 
        muted 
        playsInline 
        className="fixed inset-0 w-full h-full object-cover opacity-30 mix-blend-screen pointer-events-none z-0"
      >
        <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_064122_c4750c0e-7476-4b44-94a2-a85a65c63bf2.mp4" type="video/mp4" />
      </video>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="liquid-glass w-full max-w-md p-8 rounded-2xl z-10 border border-white/10 shadow-2xl bg-[#0e1014]/80 backdrop-blur-2xl"
      >
        {/* Header */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-full bg-[#3d81e3]/20 border border-[#3d81e3]/30 flex items-center justify-center mb-4">
            {isForgotFlow ? (
              <ShieldCheck className="w-6 h-6 text-[#3d81e3]" />
            ) : (
              <Rocket className="w-6 h-6 text-[#3d81e3]" />
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tighter">SpaceAi</h1>
          <p className="text-white/50 text-sm mt-2 text-center">
            {mode === 'signin' && 'Welcome back, Commander'}
            {mode === 'signup' && 'Create your command center account'}
            {mode === 'forgot_email' && 'Enter your email to reset password'}
            {mode === 'forgot_sent' && 'Check your inbox!'}
            {mode === 'reset_password' && 'Choose a new secure password'}
            {mode === 'reset_done' && 'Password reset successful!'}
          </p>
        </div>

        {/* Supabase not ready */}
        {!isSupabaseReady && (
          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 mb-6 text-sm text-yellow-200">
            Configure Supabase in Settings first, or continue as Guest below.
          </div>
        )}

        {/* Status */}
        <AnimatePresence>
          {status && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`rounded-lg p-4 mb-6 text-sm border ${
                statusType === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-200' : 
                statusType === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-200' :
                'bg-blue-500/10 border-blue-500/20 text-blue-200'
              }`}
            >
              {status}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========== EMAIL SENT SUCCESS ========== */}
        {mode === 'forgot_sent' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-4 py-4"
          >
            <div className="w-16 h-16 rounded-full bg-[#3d81e3]/20 border border-[#3d81e3]/30 flex items-center justify-center">
              <Send className="w-8 h-8 text-[#3d81e3]" />
            </div>
            <div className="text-center">
              <p className="text-white/80 mb-2">We've sent a reset link to:</p>
              <p className="text-[#3d81e3] font-semibold">{email}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 w-full text-sm text-white/60 space-y-2">
              <p>📧 Open the email from Supabase</p>
              <p>🔗 Click the "Reset password" link</p>
              <p>🔄 You'll be redirected back here to set a new password</p>
            </div>
            <p className="text-white/30 text-xs text-center mt-2">
              Didn't receive it? Check your spam folder or{' '}
              <button onClick={goToForgot} className="text-[#3d81e3] hover:underline">try again</button>
            </p>
            <button
              onClick={goToSignIn}
              className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm mt-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
            </button>
          </motion.div>
        )}

        {/* ========== RESET DONE ========== */}
        {mode === 'reset_done' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-4 py-6"
          >
            <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-green-400" />
            </div>
            <p className="text-white/80 text-center">Your password has been updated successfully!</p>
            <button
              onClick={goToSignIn}
              className="w-full h-12 bg-[#3d81e3] hover:bg-[#3d81e3]/90 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-[0_0_15px_rgba(61,129,227,0.3)]"
            >
              Sign In Now <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* ========== FORMS ========== */}
        {(mode === 'signin' || mode === 'signup' || mode === 'forgot_email' || mode === 'reset_password') && (
          <>
            <div className="space-y-4 mb-6">
              <AnimatePresence mode="popLayout">
                {/* Email (signin, signup, forgot_email) */}
                {(mode === 'signin' || mode === 'signup' || mode === 'forgot_email') && (
                  <motion.div 
                    key="email-field"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="relative"
                  >
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/40">
                      <Mail className="w-5 h-5" />
                    </div>
                    <input
                      id="login-email"
                      type="email"
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white placeholder-white/40 focus:outline-none focus:border-[#3d81e3]/50 focus:ring-1 focus:ring-[#3d81e3]/50 transition-all"
                      disabled={loading}
                    />
                  </motion.div>
                )}

                {/* Password (signin, signup) */}
                {(mode === 'signin' || mode === 'signup') && (
                  <motion.div 
                    key="password-field"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="relative"
                  >
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/40">
                      <Lock className="w-5 h-5" />
                    </div>
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-12 text-white placeholder-white/40 focus:outline-none focus:border-[#3d81e3]/50 focus:ring-1 focus:ring-[#3d81e3]/50 transition-all"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-white/40 hover:text-white/80 transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </motion.div>
                )}

                {/* New Password + Confirm (reset_password) */}
                {mode === 'reset_password' && (
                  <>
                    <motion.div 
                      key="new-password"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="relative"
                    >
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/40">
                        <Lock className="w-5 h-5" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="New Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-12 text-white placeholder-white/40 focus:outline-none focus:border-[#3d81e3]/50 focus:ring-1 focus:ring-[#3d81e3]/50 transition-all"
                        disabled={loading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-white/40 hover:text-white/80 transition-colors"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </motion.div>
                    <motion.div 
                      key="confirm-password"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: 0.05 }}
                      className="relative"
                    >
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/40">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Confirm New Password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white placeholder-white/40 focus:outline-none focus:border-[#3d81e3]/50 focus:ring-1 focus:ring-[#3d81e3]/50 transition-all"
                        disabled={loading}
                      />
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Action Button */}
            <button
              onClick={handleAuth}
              disabled={loading}
              className="w-full h-12 bg-[#3d81e3] hover:bg-[#3d81e3]/90 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none shadow-[0_0_15px_rgba(61,129,227,0.3)]"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {mode === 'signin' && 'Authenticate'}
                  {mode === 'signup' && 'Create Account'}
                  {mode === 'forgot_email' && 'Send Reset Link'}
                  {mode === 'reset_password' && 'Reset Password'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {/* Bottom Links */}
            <div className="mt-6 flex flex-col items-center gap-3">
              {(mode === 'signin' || mode === 'signup') && (
                <button
                  onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); clearStatus(); }}
                  className="text-white/50 hover:text-white transition-colors text-sm"
                  disabled={loading}
                >
                  {mode === 'signin' ? "Need clearance? Sign Up" : "Already authorized? Sign In"}
                </button>
              )}
              
              {mode === 'signin' && (
                <button
                  onClick={goToForgot}
                  className="text-[#3d81e3]/60 hover:text-[#3d81e3] transition-colors text-sm font-medium"
                  disabled={loading}
                >
                  Forgot password?
                </button>
              )}

              {(mode === 'forgot_email' || mode === 'reset_password') && (
                <button
                  onClick={goToSignIn}
                  className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm"
                  disabled={loading}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
                </button>
              )}
            </div>

            <div className="my-6 flex items-center gap-4 text-white/20">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-xs font-mono uppercase">or</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <button
              onClick={signInAsGuest}
              className="w-full h-12 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              Continue as Guest
            </button>
          </>
        )}
      </motion.div>
    </div>
  );
}
