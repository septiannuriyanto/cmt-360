import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import Select from '../../components/Select';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { type AdminUser, formatDateTime, useAdminUsers, useCompanyOptions } from './useAdminData';
import { type Application, useApplications } from './useApplications';
import { Badge, ErrorBox, Field, PrimaryButton, Toggle } from './ui';
import { DEFAULT_PASSWORD, MIN_ADMIN_PASSWORD_LENGTH, friendlyError, generatePassword, panelStyle, secondaryButtonStyle } from './styles';

interface CatalogItem {
  id: string;
  application_id: string;
  code: string;
  name: string;
}

interface AccessData {
  memberships: { application_id: string; is_active: boolean }[];
  userRoles: { application_id: string; role_id: string }[];
  userPrivileges: { application_id: string; privilege_id: string }[];
  userPositions: { application_id: string; position_id: string }[];
  roles: CatalogItem[];
  positions: CatalogItem[];
  privileges: CatalogItem[];
  rolePrivileges: { role_id: string; privilege_id: string }[];
}

const sectionTitle: React.CSSProperties = { fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--text-color)' };
const checkboxStyle: React.CSSProperties = { width: '1rem', height: '1rem', accentColor: 'var(--dark-green)', cursor: 'pointer', flexShrink: 0 };

const ProfileSection: React.FC<{ user: AdminUser; isSelf: boolean; onSaved: () => void }> = ({ user, isSelf, onSaved }) => {
  const companies = useCompanyOptions();
  const [fullName, setFullName] = useState(user.full_name ?? '');
  const [employeeId, setEmployeeId] = useState(user.employee_id ?? '');
  const [companyId, setCompanyId] = useState(user.company_id ?? '');
  const [isSuperUser, setIsSuperUser] = useState(user.is_super_user);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const dirty = fullName !== (user.full_name ?? '') || employeeId !== (user.employee_id ?? '') || companyId !== (user.company_id ?? '') || isSuperUser !== user.is_super_user;

  const save = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    const { error: err } = await supabase.rpc('admin_update_profile', {
      p_user_id: user.id,
      p_full_name: fullName,
      p_employee_id: employeeId,
      p_company_id: companyId || null,
      p_is_super_user: isSuperUser,
    });
    setSaving(false);
    if (err) return setError(err.message);
    setSaved(true);
    onSaved();
  };

  return (
    <section style={panelStyle}>
      <h2 style={sectionTitle}>Profile</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        <Field label="Full Name" htmlFor="profile-name">
          <input id="profile-name" className="input-field" value={fullName} onChange={(e) => setFullName(e.target.value.toUpperCase())} style={{ textTransform: 'uppercase' }} />
        </Field>
        <Field label="Employee ID" htmlFor="profile-employee">
          <input id="profile-employee" className="input-field" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
        </Field>
        <Field label="Company">
          <Select value={companyId} onChange={setCompanyId} options={companies.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))} placeholder="No company" />
        </Field>
      </div>
      <Toggle
        checked={isSuperUser}
        onChange={setIsSuperUser}
        disabled={isSelf}
        label={isSelf ? 'Super user (you can\'t remove your own access)' : 'Super user: full access to every app and to Admin Management'}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem' }}>
        {saved && !dirty && <span style={{ fontSize: '0.85rem', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}><CheckCircle2 size={16} /> Saved</span>}
        <PrimaryButton onClick={save} disabled={!dirty || saving}>{saving ? 'Saving...' : 'Save Profile'}</PrimaryButton>
      </div>
    </section>
  );
};

const ResetPasswordSection: React.FC<{ user: AdminUser; onReset: () => void }> = ({ user, onReset }) => {
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneFor, setDoneFor] = useState<string | null>(null);

  const reset = async () => {
    if (!window.confirm(`Reset the password for ${user.email}? Their current password stops working immediately.`)) return;
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.rpc('admin_reset_password', { p_user_id: user.id, p_password: password });
    setSaving(false);
    if (err) return setError(err.message);
    setDoneFor(password);
    onReset();
  };

  return (
    <section style={panelStyle}>
      <div>
        <h2 style={sectionTitle}>Reset Password</h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-color)', opacity: 0.6, marginTop: '0.25rem' }}>
          Sets a new default password. The user will be asked to change it after signing in.
        </p>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <input aria-label="New password" className="input-field" value={password} onChange={(e) => { setPassword(e.target.value); setDoneFor(null); }} style={{ fontFamily: 'ui-monospace, monospace', flex: '1 1 200px', width: 'auto' }} />
        <button type="button" onClick={() => { setPassword(generatePassword()); setDoneFor(null); }} aria-label="Generate random password" title="Generate random password" className="btn-primary" style={{ ...secondaryButtonStyle, padding: '0 0.875rem', display: 'flex', alignItems: 'center' }}>
          <RefreshCw size={16} />
        </button>
        <PrimaryButton onClick={reset} disabled={password.length < MIN_ADMIN_PASSWORD_LENGTH || saving}>{saving ? 'Resetting...' : 'Reset Password'}</PrimaryButton>
      </div>
      {doneFor && (
        <div role="status" style={{ fontSize: '0.875rem', color: 'var(--text-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--primary-color)' }} />
          Password reset. Share it with the user: <code style={{ fontWeight: 600 }}>{doneFor}</code>
        </div>
      )}
      {error && <ErrorBox>{error}</ErrorBox>}
    </section>
  );
};

const AppAccessCard: React.FC<{ app: Application; userId: string; data: AccessData; onChange: () => void }> = ({ app, userId, data, onChange }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const membership = data.memberships.find((m) => m.application_id === app.id);
  const roles = data.roles.filter((r) => r.application_id === app.id);
  const positions = data.positions.filter((p) => p.application_id === app.id);
  const privileges = data.privileges.filter((p) => p.application_id === app.id);
  const heldRoles = new Set(data.userRoles.filter((r) => r.application_id === app.id).map((r) => r.role_id));
  const directPrivileges = new Set(data.userPrivileges.filter((p) => p.application_id === app.id).map((p) => p.privilege_id));
  const viaRole = new Set(data.rolePrivileges.filter((rp) => heldRoles.has(rp.role_id)).map((rp) => rp.privilege_id));
  const positionId = data.userPositions.find((p) => p.application_id === app.id)?.position_id ?? '';

  // Runs one write, then reloads everything so the card reflects the DB
  const run = async (op: () => PromiseLike<{ error: { code?: string; message: string } | null }>) => {
    setBusy(true);
    setError(null);
    const { error: err } = await op();
    if (err) setError(friendlyError(err));
    onChange();
    setBusy(false);
  };

  const setAccess = (on: boolean) => run(() => membership
    ? supabase.from('user_applications').update({ is_active: on }).eq('user_id', userId).eq('application_id', app.id)
    : supabase.from('user_applications').insert({ user_id: userId, application_id: app.id }));

  const toggleRole = (roleId: string) => run(() => heldRoles.has(roleId)
    ? supabase.from('user_app_roles').delete().eq('user_id', userId).eq('role_id', roleId)
    : supabase.from('user_app_roles').insert({ user_id: userId, application_id: app.id, role_id: roleId }));

  const togglePrivilege = (privilegeId: string) => run(() => directPrivileges.has(privilegeId)
    ? supabase.from('user_app_privileges').delete().eq('user_id', userId).eq('privilege_id', privilegeId)
    : supabase.from('user_app_privileges').insert({ user_id: userId, application_id: app.id, privilege_id: privilegeId }));

  const setPosition = (id: string) => run(() => id
    ? supabase.from('user_app_positions').upsert({ user_id: userId, application_id: app.id, position_id: id }, { onConflict: 'user_id,application_id' })
    : supabase.from('user_app_positions').delete().eq('user_id', userId).eq('application_id', app.id));

  const active = !!membership?.is_active;

  return (
    <section style={{ ...panelStyle, opacity: busy ? 0.7 : 1, transition: 'opacity 0.15s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--text-color)' }}>{app.name}</h3>
          <Badge tone="gray">{app.code}</Badge>
          {!app.is_active && <Badge tone="amber">App inactive</Badge>}
        </div>
        <Toggle checked={active} onChange={setAccess} disabled={busy} label={active ? 'Has access' : 'No access'} />
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}

      {membership && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', opacity: active ? 1 : 0.5 }}>
          <Field label="Roles">
            {roles.length === 0 ? <span style={{ fontSize: '0.85rem', opacity: 0.6 }}>No roles defined for this app.</span> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {roles.map((r) => (
                  <label key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={heldRoles.has(r.id)} disabled={busy} onChange={() => toggleRole(r.id)} style={checkboxStyle} />
                    <span><strong>{r.code}</strong> <span style={{ opacity: 0.6 }}>{r.name}</span></span>
                  </label>
                ))}
              </div>
            )}
          </Field>

          <Field label="Privileges" hint="Ticked & greyed: granted by a role. Others are extra grants for this user only.">
            {privileges.length === 0 ? <span style={{ fontSize: '0.85rem', opacity: 0.6 }}>No privileges defined for this app.</span> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {privileges.map((p) => {
                  const inherited = viaRole.has(p.id);
                  return (
                    <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: inherited ? 'default' : 'pointer', opacity: inherited ? 0.6 : 1 }} title={p.name}>
                      <input type="checkbox" checked={inherited || directPrivileges.has(p.id)} disabled={busy || inherited} onChange={() => togglePrivilege(p.id)} style={checkboxStyle} />
                      <span style={{ fontWeight: 600 }}>{p.code}</span>
                      {inherited && <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>via role</span>}
                    </label>
                  );
                })}
              </div>
            )}
          </Field>

          <Field label="Position">
            <Select value={positionId} onChange={setPosition} options={positions.map((p) => ({ value: p.id, label: p.name }))} placeholder={positions.length ? 'No position' : 'No positions defined'} />
          </Field>
        </div>
      )}
    </section>
  );
};

const UserDetail: React.FC = () => {
  const { userId = '' } = useParams();
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const { users, loading, error, reload } = useAdminUsers();
  const { applications } = useApplications();
  const [access, setAccess] = useState<AccessData | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  // Bumped to refetch access after a change
  const [accessVersion, setAccessVersion] = useState(0);

  const user = useMemo(() => users.find((u) => u.id === userId), [users, userId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase.from('user_applications').select('application_id, is_active').eq('user_id', userId),
      supabase.from('user_app_roles').select('application_id, role_id').eq('user_id', userId),
      supabase.from('user_app_privileges').select('application_id, privilege_id').eq('user_id', userId),
      supabase.from('user_app_positions').select('application_id, position_id').eq('user_id', userId),
      supabase.from('app_roles').select('id, application_id, code, name').order('code'),
      supabase.from('app_positions').select('id, application_id, code, name').order('sort_order').order('name'),
      supabase.from('privileges').select('id, application_id, code, name').order('code'),
      supabase.from('app_role_privileges').select('role_id, privilege_id'),
    ]).then(([m, ur, up, upos, r, pos, p, rp]) => {
      if (cancelled) return;
      const err = [m, ur, up, upos, r, pos, p, rp].find((x) => x.error)?.error;
      setAccessError(err ? err.message : null);
      if (err) return;
      setAccess({
      memberships: m.data ?? [],
      userRoles: ur.data ?? [],
      userPrivileges: up.data ?? [],
      userPositions: upos.data ?? [],
      roles: r.data ?? [],
      positions: pos.data ?? [],
      privileges: p.data ?? [],
      rolePrivileges: rp.data ?? [],
      });
    });
    return () => { cancelled = true; };
  }, [userId, accessVersion]);

  const back = (
    <button
      onClick={() => navigate('/dashboard/admin/users')}
      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', color: 'var(--text-color)', opacity: 0.7, fontWeight: 600, fontSize: '0.9rem', padding: 0, alignSelf: 'flex-start' }}
    >
      <ArrowLeft size={16} /> Back to Users
    </button>
  );

  if (loading) return <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>{back}<p style={{ opacity: 0.6 }}>Loading...</p></div>;
  if (error || !user) return <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>{back}<ErrorBox>{error ?? 'User not found.'}</ErrorBox></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {back}
      <header>
        <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {user.full_name || user.email}
          {user.is_super_user && <Badge tone="purple">Super User</Badge>}
          {user.is_default_password && <Badge tone="amber">Default Password</Badge>}
        </h1>
        <p style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.9rem' }}>
          {user.email} · Created {formatDateTime(user.created_at)} · Last sign in {formatDateTime(user.last_sign_in_at)}
        </p>
      </header>

      {/* key: reset the form's local state when switching to a different user */}
      <ProfileSection key={user.id} user={user} isSelf={user.id === me?.id} onSaved={reload} />
      <ResetPasswordSection key={`pw-${user.id}`} user={user} onReset={reload} />

      <h2 style={{ ...sectionTitle, marginTop: '0.5rem' }}>App Access</h2>
      {user.is_super_user && (
        <p style={{ fontSize: '0.875rem', color: 'var(--text-color)', opacity: 0.7, marginTop: '-0.75rem' }}>
          Super users can use every active app regardless of the settings below.
        </p>
      )}
      {accessError && <ErrorBox>{accessError}</ErrorBox>}
      {access && applications.map((app) => (
        <AppAccessCard key={app.id} app={app} userId={user.id} data={access} onChange={() => setAccessVersion((v) => v + 1)} />
      ))}
    </div>
  );
};

export default UserDetail;
