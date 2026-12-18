import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, setRememberMe, isSupabaseConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

const PROFILE_COLUMNS = 'id, full_name, phone, avatar_url, role, created_at';

export const ROLE_HOME = { buyer: '/buyer', seller: '/seller', admin: '/admin' };
export const roleHome = (role) => ROLE_HOME[role] || '/';

async function fetchProfile(userId) {
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

class ConfigError extends Error {
  constructor() {
    super('Supabase is not configured');
    this.code = 'config';
  }
}

function assertConfigured() {
  if (!isSupabaseConfigured) throw new ConfigError();
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  // True after a deliberate logout: the guard then sends to a plain /login
  // instead of /login?next=<the page the user left>.
  const [signedOut, setSignedOut] = useState(false);
  // True while a password-reset code is being turned into a session: the
  // guest-only pages then send to /reset-password, not to the dashboard.
  const [recovering, setRecovering] = useState(false);
  // Remember which user the loaded profile belongs to, so there is never a
  // render where a session exists but the profile is silently "missing".
  const [profileState, setProfileState] = useState({ userId: null, data: null });

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) setSession(data.session);
      })
      .finally(() => {
        if (mounted) setInitializing(false);
      });

    // Never await Supabase calls inside this callback (can deadlock the client).
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) setSignedOut(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      setProfileState({ userId: null, data: null });
      return;
    }
    if (profileState.userId === userId) return;

    let cancelled = false;
    fetchProfile(userId)
      .then((data) => !cancelled && setProfileState({ userId, data }))
      .catch(() => !cancelled && setProfileState({ userId, data: null }));
    return () => {
      cancelled = true;
    };
  }, [userId, profileState.userId]);

  const profileLoading = Boolean(userId) && profileState.userId !== userId;
  const profile = userId && profileState.userId === userId ? profileState.data : null;

  const refreshProfile = useCallback(async () => {
    if (!userId) return null;
    const data = await fetchProfile(userId);
    setProfileState({ userId, data });
    return data;
  }, [userId]);

  const signIn = useCallback(async ({ email, password, remember = true }) => {
    assertConfigured();
    setRememberMe(remember);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    const loaded = await fetchProfile(data.user.id);
    setProfileState({ userId: data.user.id, data: loaded });
    return loaded;
  }, []);

  // Public signup is for buyers only: the DB trigger always assigns 'buyer'.
  // Staff (sellers) are created by an admin via the "create-staff" Edge Function.
  const signUp = useCallback(async ({ fullName, email, password }) => {
    assertConfigured();
    setRememberMe(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) throw error;

    // With email confirmation on, Supabase hides "already registered" by
    // returning a user with no identities.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const existsError = new Error('User already registered');
      existsError.code = 'user_already_exists';
      throw existsError;
    }

    if (!data.session) return { needsConfirmation: true, profile: null };

    const loaded = await fetchProfile(data.user.id);
    setProfileState({ userId: data.user.id, data: loaded });
    return { needsConfirmation: false, profile: loaded };
  }, []);

  const signOut = useCallback(async () => {
    setSignedOut(true);
    setRecovering(false);
    await supabase.auth.signOut();
    setProfileState({ userId: null, data: null });
  }, []);

  /**
   * Sends the "Reset password" email. Its template shows {{ .Token }} (a
   * 6-digit code); the link (if the template keeps one) still opens /reset-password.
   */
  const resetPassword = useCallback(async (email) => {
    assertConfigured();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  /** Sign-up code from the "Confirm signup" email → session (GuestRoute then follows ?next=). */
  const verifySignupCode = useCallback(async (email, token) => {
    assertConfigured();
    setRememberMe(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'signup' });
    if (error) throw error;
  }, []);

  /** Sends the sign-up code again (Supabase allows one email per address per minute by default). */
  const resendSignupCode = useCallback(async (email) => {
    assertConfigured();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    if (error) throw error;
  }, []);

  /** Password-reset code → a recovery session; the guest pages then open /reset-password. */
  const verifyResetCode = useCallback(async (email, token) => {
    assertConfigured();
    setRememberMe(false); // a recovery session should not outlive the browser
    setRecovering(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'recovery' });
    if (error) {
      setRecovering(false);
      throw error;
    }
  }, []);

  /**
   * Google sign-in. Checks first that the provider is switched on (otherwise
   * Supabase would show a bare JSON error page), then leaves for Google.
   * Back at /login?next=…, detectSessionInUrl exchanges the PKCE code.
   */
  const signInWithGoogle = useCallback(async (next) => {
    assertConfigured();
    const settings = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_KEY },
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (settings && !settings.external?.google) {
      const err = new Error('Google provider is not enabled');
      err.code = 'google_disabled';
      throw err;
    }
    setRememberMe(true);
    const redirectTo = `${window.location.origin}/login${next ? `?next=${encodeURIComponent(next)}` : ''}`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
    window.location.assign(data.url);
  }, []);

  const updatePassword = useCallback(async (password) => {
    assertConfigured();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      role: profile?.role ?? null,
      loading: initializing || profileLoading,
      signedOut,
      recovering,
      signIn,
      signUp,
      signOut,
      signInWithGoogle,
      verifySignupCode,
      resendSignupCode,
      resetPassword,
      verifyResetCode,
      updatePassword,
      refreshProfile,
    }),
    [
      session,
      profile,
      initializing,
      profileLoading,
      signedOut,
      recovering,
      signIn,
      signUp,
      signOut,
      signInWithGoogle,
      verifySignupCode,
      resendSignupCode,
      resetPassword,
      verifyResetCode,
      updatePassword,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
