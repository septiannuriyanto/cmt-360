import React, { Fragment, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import Select from '../../components/Select';
import { APP_CODE, supabase } from '../../lib/supabase';
import { type AccessOverview, type AdminUser, type CompanyOption, formatDateTime, useAccessOverview, useAdminUsers, useCompanyOptions } from './useAdminData';
import { type Application, useApplications } from './useApplications';
import { Badge, EmptyRow, ErrorBox, Field, Modal, PageHeader, PrimaryButton, SearchInput, Toggle } from './ui';
import { DEFAULT_PASSWORD, MIN_ADMIN_PASSWORD_LENGTH, generatePassword, linkButtonStyle, panelStyle, secondaryButtonStyle, tdStyle, thStyle } from './styles';

const AddUserDialog: React.FC<{ companies: CompanyOption[]; app: Application | undefined; onClose: () => void; onCreated: (id: string) => void }> = ({ companies, app, onClose, onCreated }) => {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSave = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && password.length >= MIN_ADMIN_PASSWORD_LENGTH && !saving;

  const save = async () => {
    setSaving(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('admin_create_user', {
      p_email: email.trim(),
      p_password: password,
      p_full_name: fullName.trim() || null,
      p_employee_id: employeeId.trim() || null,
      p_company_id: companyId || null,
    });
    if (err) {
      setSaving(false);
      return setError(err.message);
    }
    const id = data as string;
    // New accounts made here are for this app
    if (app) {
      const { error: accessErr } = await supabase.from('user_applications').insert({ user_id: id, application_id: app.id });
      if (accessErr) {
        setSaving(false);
        return setError(`Account created, but granting ${app.code} access failed: ${accessErr.message}. Open the user to grant it.`);
      }
    }
    setSaving(false);
    onCreated(id);
  };

  return (
    <Modal
      title="Add User"
      onClose={onClose}
      footer={
        <>
          <button className="btn-primary" onClick={onClose} style={secondaryButtonStyle}>Cancel</button>
          <PrimaryButton onClick={save} disabled={!canSave}>{saving ? 'Creating...' : 'Create User'}</PrimaryButton>
        </>
      }
    >
      <Field label="Email" htmlFor="new-user-email">
        <input id="new-user-email" className="input-field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@email.com" autoFocus />
      </Field>
      <Field label="Full Name" htmlFor="new-user-name">
        <input id="new-user-name" className="input-field" value={fullName} onChange={(e) => setFullName(e.target.value.toUpperCase())} style={{ textTransform: 'uppercase' }} />
      </Field>
      <Field label="Employee ID" htmlFor="new-user-employee">
        <input id="new-user-employee" className="input-field" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
      </Field>
      <Field label="Company">
        <Select value={companyId} onChange={setCompanyId} options={companies.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))} placeholder="No company" />
      </Field>
      {app && <p style={{ fontSize: '0.85rem', opacity: 0.7 }}>The account gets access to {app.name} ({app.code}). Assign roles on the next screen.</p>}
      <Field label="Default Password" htmlFor="new-user-password" hint="Share it with the user; they'll be asked to change it after signing in">
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input id="new-user-password" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} style={{ fontFamily: 'ui-monospace, monospace' }} />
          <button type="button" onClick={() => setPassword(generatePassword())} aria-label="Generate random password" title="Generate random password" className="btn-primary" style={{ ...secondaryButtonStyle, padding: '0 0.875rem', display: 'flex', alignItems: 'center' }}>
            <RefreshCw size={16} />
          </button>
        </div>
      </Field>
      {error && <ErrorBox>{error}</ErrorBox>}
    </Modal>
  );
};

// One user's standing in one app, resolved from the overview
interface AppAccess {
  app: Application;
  active: boolean;
  position: string | null;
  roles: { id: string; code: string; name: string }[];
  // Privileges from roles ("via") plus individual grants; a privilege can be both
  privileges: { id: string; code: string; name: string; via: string[]; individual: boolean }[];
}

const accessFor = (data: AccessOverview, userId: string, app: Application, membership: { is_active: boolean }): AppAccess => {
  const roleIds = new Set(data.userRoles.filter((r) => r.user_id === userId && r.application_id === app.id).map((r) => r.role_id));
  const roles = data.roles.filter((r) => roleIds.has(r.id));
  const via = new Map<string, string[]>();
  for (const rp of data.rolePrivileges) {
    const role = roles.find((r) => r.id === rp.role_id);
    if (role) via.set(rp.privilege_id, [...(via.get(rp.privilege_id) ?? []), role.code]);
  }
  const individual = new Set(data.userPrivileges.filter((p) => p.user_id === userId && p.application_id === app.id).map((p) => p.privilege_id));
  const positionId = data.userPositions.find((p) => p.user_id === userId && p.application_id === app.id)?.position_id;
  return {
    app,
    active: membership.is_active,
    position: data.positions.find((p) => p.id === positionId)?.name ?? null,
    roles,
    privileges: data.privileges
      .filter((p) => p.application_id === app.id && (via.has(p.id) || individual.has(p.id)))
      .map((p) => ({ id: p.id, code: p.code, name: p.name, via: via.get(p.id) ?? [], individual: individual.has(p.id) })),
  };
};

const underlineButton: React.CSSProperties = { ...linkButtonStyle, textDecoration: 'underline', textUnderlineOffset: '3px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' };
const subTh: React.CSSProperties = { textAlign: 'left', padding: '0.5rem 0.75rem', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.03em', fontWeight: 600, opacity: 0.6, borderBottom: '1px solid var(--border-color)' };
const subTd: React.CSSProperties = { padding: '0.55rem 0.75rem', fontSize: '0.85rem', borderBottom: '1px solid var(--border-color)', verticalAlign: 'top' };
// Individual grants stand out from what roles bring
const INDIVIDUAL_BG = 'rgba(245, 158, 11, 0.12)';

const PositionButton: React.FC<{ access: AppAccess; open: boolean; onToggle: () => void }> = ({ access, open, onToggle }) => (
  <button type="button" onClick={(e) => { e.stopPropagation(); onToggle(); }} aria-expanded={open} style={underlineButton} title="Show privileges">
    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
    {access.position ?? 'No position'}
  </button>
);

const RoleBadges: React.FC<{ roles: AppAccess['roles'] }> = ({ roles }) =>
  roles.length ? (
    <span style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
      {roles.map((r) => <span key={r.id} title={r.name}><Badge tone="blue">{r.code}</Badge></span>)}
    </span>
  ) : <span style={{ opacity: 0.4 }}>—</span>;

const PrivilegeList: React.FC<{ access: AppAccess }> = ({ access }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
    {access.privileges.length === 0 ? (
      <span style={{ fontSize: '0.85rem', opacity: 0.6 }}>No privileges in {access.app.code}.</span>
    ) : (
      <table style={{ width: '100%', borderCollapse: 'collapse', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        <thead>
          <tr>{['Privilege', 'Name', 'Source'].map((h) => <th key={h} style={subTh}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {access.privileges.map((p) => (
            <tr key={p.id} style={{ backgroundColor: p.via.length ? 'transparent' : INDIVIDUAL_BG }}>
              <td style={{ ...subTd, fontWeight: 600, whiteSpace: 'nowrap' }}>{p.code}</td>
              <td style={{ ...subTd, opacity: 0.75 }}>{p.name}</td>
              <td style={subTd}>
                <span style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {p.via.length > 0 && <span style={{ opacity: 0.7 }}>via {p.via.join(', ')}</span>}
                  {p.individual && <Badge tone="amber">{p.via.length ? 'Also individual' : 'Individual'}</Badge>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', opacity: 0.65 }}>
      <span style={{ width: '0.8rem', height: '0.8rem', borderRadius: '0.2rem', backgroundColor: INDIVIDUAL_BG, border: '1px solid rgba(245, 158, 11, 0.5)' }} />
      Individual grants for this user only; the others come with their roles.
    </span>
  </div>
);

const subPanelStyle: React.CSSProperties = { padding: '1rem 1rem 1.25rem 2.5rem', backgroundColor: 'var(--surface-color)', borderBottom: '1px solid var(--border-color)' };

// All accounts: the user's apps, each with position and roles; a position opens its privileges
const AppsPanel: React.FC<{ user: AdminUser; apps: AppAccess[]; openApp: string | null; onToggleApp: (id: string) => void }> = ({ user, apps, openApp, onToggleApp }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
    {user.is_super_user && <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Super user: can use every active app regardless of the access below.</span>}
    {apps.length === 0 ? (
      <span style={{ fontSize: '0.85rem', opacity: 0.6 }}>Not a member of any app.</span>
    ) : (
      <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'var(--bg-color)', borderRadius: '0.6rem', overflow: 'hidden' }}>
        <thead>
          <tr>{['Application', 'Access', 'Position', 'Roles'].map((h) => <th key={h} style={subTh}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {apps.map((a) => (
            <Fragment key={a.app.id}>
              <tr style={{ opacity: a.active ? 1 : 0.55 }}>
                <td style={subTd}>
                  <span style={{ fontWeight: 600 }}>{a.app.name}</span> <span style={{ opacity: 0.6 }}>({a.app.code})</span>
                </td>
                <td style={subTd}>{a.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Access off</Badge>}</td>
                <td style={subTd}><PositionButton access={a} open={openApp === a.app.id} onToggle={() => onToggleApp(a.app.id)} /></td>
                <td style={subTd}><RoleBadges roles={a.roles} /></td>
              </tr>
              {openApp === a.app.id && (
                <tr>
                  <td colSpan={4} style={{ ...subTd, padding: '0.75rem 0.75rem 1rem 2rem' }}><PrivilegeList access={a} /></td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    )}
  </div>
);

const Users: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const showAll = params.get('all') === '1';
  const { users, loading, error } = useAdminUsers();
  const { data: overview, error: overviewError } = useAccessOverview();
  const { applications } = useApplications();
  const companies = useCompanyOptions();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  // Open sub panel: the user, and the app whose privileges show (null: just the app list)
  const [open, setOpen] = useState<{ userId: string; appId: string | null } | null>(null);

  const currentApp = applications.find((a) => a.code.toUpperCase() === APP_CODE.toUpperCase());
  const companyById = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  // Each user's apps, this app first (applications are ordered that way)
  const accessByUser = useMemo(() => {
    const map = new Map<string, AppAccess[]>();
    if (!overview) return map;
    for (const u of users) {
      const list: AppAccess[] = [];
      for (const app of applications) {
        const m = overview.memberships.find((x) => x.user_id === u.id && x.application_id === app.id);
        if (m) list.push(accessFor(overview, u.id, app, m));
      }
      map.set(u.id, list);
    }
    return map;
  }, [overview, users, applications]);

  const here = (u: AdminUser) => accessByUser.get(u.id)?.find((a) => a.app.id === currentApp?.id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      // Members view: active in this app, plus super users who can use it anyway
      if (!showAll && !(u.is_super_user || accessByUser.get(u.id)?.some((a) => a.app.id === currentApp?.id && a.active))) return false;
      if (!q) return true;
      return [u.email, u.full_name, u.employee_id, u.company_id && companyById.get(u.company_id)?.name]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [users, query, companyById, showAll, accessByUser, currentApp]);

  const setShowAll = (v: boolean) => {
    const next = new URLSearchParams(params);
    if (v) next.set('all', '1');
    else next.delete('all');
    setParams(next, { replace: true });
    setOpen(null);
  };

  const toggleUser = (userId: string) => setOpen((o) => (o?.userId === userId && o.appId === null ? null : { userId, appId: null }));
  const toggleApp = (userId: string, appId: string) =>
    setOpen((o) => (o?.userId === userId && o.appId === appId ? (showAll ? { userId, appId: null } : null) : { userId, appId }));

  const headers = showAll
    ? ['Name', 'Email', 'Employee ID', 'Company', 'App Access', 'Status', 'Last Sign In', '']
    : ['Name', 'Email', 'Employee ID', 'Company', 'Position', 'Roles', 'Status', 'Last Sign In', ''];
  const ready = !loading && !!overview && applications.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <PageHeader
        title="Users"
        subtitle={showAll ? 'Every account in the shared database, and the apps each can use.' : `Members of ${currentApp?.name ?? APP_CODE}, with their position and roles here.`}
        action={<PrimaryButton onClick={() => setAdding(true)}><Plus size={18} /> Add User</PrimaryButton>}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem 1.25rem', flexWrap: 'wrap' }}>
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, email, employee ID, company..." />
        <Toggle checked={showAll} onChange={setShowAll} label="All accounts" />
        {ready && <span style={{ fontSize: '0.85rem', opacity: 0.6 }}>{filtered.length.toLocaleString('id-ID')} {filtered.length === 1 ? 'user' : 'users'}</span>}
      </div>
      {(error || overviewError) && <ErrorBox>{error ?? overviewError}</ErrorBox>}

      <div style={{ ...panelStyle, padding: 0, gap: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i} style={thStyle}><span style={{ opacity: 0.6 }}>{h}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ready && filtered.map((u) => {
                const company = u.company_id ? companyById.get(u.company_id) : undefined;
                const apps = accessByUser.get(u.id) ?? [];
                const activeApps = apps.filter((a) => a.active).length;
                const mine = here(u);
                const isOpen = open?.userId === u.id;
                return (
                  <Fragment key={u.id}>
                    <tr onClick={() => navigate(u.id)} style={{ cursor: 'pointer' }}>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{u.full_name || <span style={{ opacity: 0.4 }}>—</span>}</td>
                      <td style={tdStyle}>{u.email}</td>
                      <td style={{ ...tdStyle, opacity: 0.8 }}>{u.employee_id || '—'}</td>
                      <td style={{ ...tdStyle, opacity: 0.8 }} title={company?.name}>{company?.code ?? '—'}</td>
                      {showAll ? (
                        <td style={tdStyle}>
                          {apps.length ? (
                            <button type="button" onClick={(e) => { e.stopPropagation(); toggleUser(u.id); }} aria-expanded={isOpen} style={underlineButton}>
                              {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              {activeApps} {activeApps === 1 ? 'app' : 'apps'}
                            </button>
                          ) : <span style={{ opacity: 0.5 }}>No apps</span>}
                        </td>
                      ) : (
                        <>
                          <td style={tdStyle}>
                            {mine ? <PositionButton access={mine} open={isOpen} onToggle={() => toggleApp(u.id, mine.app.id)} /> : <span style={{ opacity: 0.4 }}>—</span>}
                          </td>
                          <td style={tdStyle}>{mine ? <RoleBadges roles={mine.roles} /> : <span style={{ opacity: 0.4 }}>—</span>}</td>
                        </>
                      )}
                      <td style={tdStyle}>
                        <span style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                          {u.is_super_user && <Badge tone="purple">Super User</Badge>}
                          {u.is_default_password && <Badge tone="amber">Default Password</Badge>}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, opacity: 0.7, whiteSpace: 'nowrap' }}>{formatDateTime(u.last_sign_in_at)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <button onClick={(e) => { e.stopPropagation(); navigate(u.id); }} style={linkButtonStyle}>Manage</button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td colSpan={headers.length} style={subPanelStyle}>
                          {showAll ? (
                            <AppsPanel user={u} apps={apps} openApp={open.appId} onToggleApp={(appId) => toggleApp(u.id, appId)} />
                          ) : mine && <PrivilegeList access={mine} />}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {ready && filtered.length === 0 && <EmptyRow colSpan={headers.length}>{showAll || query ? 'No users found.' : `No members of ${APP_CODE} yet. Turn on "All accounts" to find existing ones.`}</EmptyRow>}
              {!ready && !error && !overviewError && <EmptyRow colSpan={headers.length}>Loading...</EmptyRow>}
            </tbody>
          </table>
        </div>
      </div>

      {adding && (
        <AddUserDialog
          companies={companies}
          app={currentApp}
          onClose={() => setAdding(false)}
          onCreated={(id) => navigate(id)}
        />
      )}
    </div>
  );
};

export default Users;
