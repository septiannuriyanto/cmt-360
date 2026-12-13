import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { APP_CODE, supabase } from '../lib/supabase';

export interface Profile {
  fullName: string | null;
  employeeId: string | null;
  company: { id: string; code: string; name: string } | null;
  // Still on the admin-issued password; flips to false in the DB when the password changes
  isDefaultPassword: boolean;
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  // Role codes held in this app (public.user_app_roles); empty when signed out
  roles: string[];
  // Effective privilege codes in this app: from the roles plus direct grants (public.user_app_privileges)
  privileges: string[];
  // Position name in this app (public.user_app_positions), display only; null when unassigned
  position: string | null;
  // Signed-in user's public.profiles row; null when signed out
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
  // profiles.is_super_user: full access to every app, regardless of roles and grants
  isSuperUser: boolean;
  // Always true for super users
  hasRole: (roleCode: string) => boolean;
  can: (privilegeCode: string) => boolean;
  // True until the stored session and its app access have been resolved
  loading: boolean;
  // Why the last session was rejected (e.g. no access to this app); shown on the login page
  accessError: string | null;
  // identifier: email or Employee ID
  signIn: (identifier: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  // Re-checks the current password, then sets the new one. Resolves to an error message, or null on success
  changePassword: (currentPassword: string, newPassword: string) => Promise<string | null>;
}

interface AppAccess {
  roles: string[];
  privileges: string[];
  position: string | null;
  isSuperUser: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface ProfileRow {
  full_name: string | null;
  employee_id: string | null;
  is_default_password: boolean;
  company: { id: string; code: string; name: string } | null;
}

const fetchProfile = async (userId: string): Promise<Profile | null> => {
  const { data } = await supabase
    .from('profiles')
    .select('full_name, employee_id, is_default_password, company:companies (id, code, name)')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();
  if (!data) return null;
  return { fullName: data.full_name, employeeId: data.employee_id, company: data.company, isDefaultPassword: data.is_default_password };
};

const NO_ACCESS_MESSAGE = `This account doesn't have access to ${APP_CODE}. Contact your administrator.`;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  // Undefined until membership in this app has been confirmed for the current user
  const [access, setAccess] = useState<AppAccess | undefined>(undefined);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoading(false);
    });
    // Keeps state in sync with token refreshes, sign-outs and other tabs
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Resolve membership, roles and privileges in this app whenever the signed-in user changes.
  // Runs outside onAuthStateChange: awaiting Supabase calls inside that callback can deadlock.
  const userId = session?.user.id;
  useEffect(() => {
    setAccess(undefined);
    setProfile(null);
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      supabase.rpc('has_app_access', { app_code: APP_CODE }),
      supabase.rpc('get_app_roles', { app_code: APP_CODE }),
      supabase.rpc('get_app_privileges', { app_code: APP_CODE }),
      supabase.rpc('get_app_position', { app_code: APP_CODE }),
      supabase.rpc('is_super_user'),
      fetchProfile(userId),
    ]).then(async ([accessRes, rolesRes, privRes, positionRes, superRes, profileRow]) => {
      if (cancelled) return;
      const error = accessRes.error ?? rolesRes.error ?? privRes.error ?? positionRes.error ?? superRes.error;
      if (error || !accessRes.data) {
        setAccessError(error ? `Couldn't verify app access: ${error.message}` : NO_ACCESS_MESSAGE);
        await supabase.auth.signOut();
        return;
      }
      setProfile(profileRow);
      setAccess({
        roles: (rolesRes.data as string[] | null) ?? [],
        privileges: (privRes.data as string[] | null) ?? [],
        position: (positionRes.data as string | null) ?? null,
        isSuperUser: superRes.data === true,
      });
    });
    return () => { cancelled = true; };
  }, [userId]);

  // Resolves to an error message, or null on success
  const signIn = async (identifier: string, password: string) => {
    setAccessError(null);
    // Employee IDs are resolved to their account email first (Auth only signs in by email)
    const { data: email, error: lookupError } = await supabase.rpc('resolve_login_email', { p_identifier: identifier });
    if (lookupError) return lookupError.message;
    // Unknown Employee ID: same answer as a wrong password, so IDs can't be probed from here
    if (!email) return 'Invalid login credentials';
    const { error } = await supabase.auth.signInWithPassword({ email: email as string, password });
    if (error) return error.message;
    // Audit which app this login came from; access itself is checked by the effect above
    const { data, error: rpcError } = await supabase.rpc('record_login', { app_code: APP_CODE, user_agent: navigator.userAgent });
    if (rpcError || !data) {
      await supabase.auth.signOut();
      return rpcError ? `Couldn't verify app access: ${rpcError.message}` : NO_ACCESS_MESSAGE;
    }
    return null;
  };

  const signOut = async () => {
    setAccessError(null);
    await supabase.auth.signOut();
  };

  const refreshProfile = useCallback(async () => {
    if (userId) setProfile(await fetchProfile(userId));
  }, [userId]);

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const email = session?.user.email;
    if (!email) return 'You need to be signed in to change your password.';
    // updateUser doesn't check the old password, so confirm it by signing in again
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (verifyError) return verifyError.message === 'Invalid login credentials' ? 'Current password is incorrect.' : verifyError.message;
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return error.message;
    await refreshProfile();
    return null;
  };

  const loading = sessionLoading || (!!session && !access);
  const hasRole = useCallback((code: string) => !!access && (access.isSuperUser || access.roles.includes(code.toUpperCase())), [access]);
  const can = useCallback((code: string) => !!access?.privileges.includes(code.toUpperCase()), [access]);

  return (
    <AuthContext.Provider
      value={{
        // Only expose a session once it's cleared for this app, so guards never let a non-member through
        session: access ? session : null,
        user: access ? session?.user ?? null : null,
        roles: access?.roles ?? [],
        privileges: access?.privileges ?? [],
        position: access?.position ?? null,
        profile: access ? profile : null,
        refreshProfile,
        isSuperUser: access?.isSuperUser ?? false,
        hasRole,
        can,
        loading,
        accessError,
        signIn,
        signOut,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
