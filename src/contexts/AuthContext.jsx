import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, siteUrl, friendlyError } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);

  const loadProfile = useCallback(async (userId) => {
    if (!userId) return setProfile(null);
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) console.error(error);
    setProfile(data || null);
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await loadProfile(data.session?.user?.id);
      if (alive) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // Defer the profile query so it does not run inside the auth callback.
      setTimeout(() => loadProfile(s?.user?.id), 0);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo(() => {
    const role = profile?.role || null;
    return {
      session,
      user: session?.user || null,
      profile,
      role,
      loading,
      recovery,
      isTeam: ['admin', 'staff', 'installer'].includes(role),
      isStaff: ['admin', 'staff'].includes(role),
      isAdmin: role === 'admin',
      refreshProfile: () => loadProfile(session?.user?.id),
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error(/invalid login/i.test(error.message) ? 'Wrong email or password.' : /confirm/i.test(error.message) ? 'Please verify your email first. Check your inbox for the link.' : friendlyError(error));
      },
      async signUp({ fullName, email, password, phone }) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim(), phone: phone.trim() }, emailRedirectTo: `${siteUrl}/login?verified=1` },
        });
        if (error) throw new Error(friendlyError(error));
        return data;
      },
      async signOut() {
        await supabase.auth.signOut();
        setProfile(null);
      },
      async sendReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl}/reset-password` });
        if (error) throw new Error(friendlyError(error));
      },
      async updatePassword(password) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw new Error(friendlyError(error));
        setRecovery(false);
      },
    };
  }, [session, profile, loading, recovery, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
