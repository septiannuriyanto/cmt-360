import React, { useEffect, useState } from 'react';
import Select from '../../components/Select';
import { supabase } from '../../lib/supabase';
import CatalogPanel from './CatalogPanel';
import { useApplications } from './useApplications';
import { ErrorBox, Field, PageHeader } from './ui';
import { friendlyError, panelStyle, tdStyle, thStyle } from './styles';

interface Item {
  id: string;
  code: string;
  name: string;
}

// Which privileges each role grants by default (app_role_privileges), as a checkbox grid
const RolePrivilegeMatrix: React.FC<{ applicationId: string; version: number }> = ({ applicationId, version }) => {
  const [roles, setRoles] = useState<Item[]>([]);
  const [privileges, setPrivileges] = useState<Item[]>([]);
  // "roleId:privilegeId"
  const [granted, setGranted] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase.from('app_roles').select('id, code, name').eq('application_id', applicationId).order('code'),
      supabase.from('privileges').select('id, code, name').eq('application_id', applicationId).order('code'),
      supabase.from('app_role_privileges').select('role_id, privilege_id').eq('application_id', applicationId),
    ]).then(([r, p, rp]) => {
      if (cancelled) return;
      const err = r.error ?? p.error ?? rp.error;
      setError(err ? err.message : null);
      if (err) return;
      setRoles(r.data ?? []);
      setPrivileges(p.data ?? []);
      setGranted(new Set((rp.data ?? []).map((x) => `${x.role_id}:${x.privilege_id}`)));
    });
    return () => { cancelled = true; };
  }, [applicationId, version]);

  const toggle = async (roleId: string, privilegeId: string) => {
    const key = `${roleId}:${privilegeId}`;
    const on = granted.has(key);
    setBusy(key);
    const { error: err } = on
      ? await supabase.from('app_role_privileges').delete().eq('role_id', roleId).eq('privilege_id', privilegeId)
      : await supabase.from('app_role_privileges').insert({ role_id: roleId, privilege_id: privilegeId, application_id: applicationId });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    setGranted((prev) => {
      const next = new Set(prev);
      if (on) next.delete(key); else next.add(key);
      return next;
    });
  };

  return (
    <section style={{ ...panelStyle, padding: 0, gap: 0, overflow: 'hidden' }}>
      <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)' }}>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 'bold', color: 'var(--text-color)' }}>Role Privileges</h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-color)', opacity: 0.6, marginTop: '0.25rem' }}>
          Privileges each role grants. Changes apply to everyone holding the role on their next page load.
        </p>
      </div>
      {error && <div style={{ padding: '1rem 1.25rem 0' }}><ErrorBox>{error}</ErrorBox></div>}
      {roles.length === 0 || privileges.length === 0 ? (
        <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-color)', opacity: 0.6 }}>
          Add at least one role (in Applications) and one privilege to assign them.
        </p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Privilege</span></th>
                {roles.map((r) => (
                  <th key={r.id} style={{ ...thStyle, textAlign: 'center' }} title={r.name}><span style={{ opacity: 0.6 }}>{r.code}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {privileges.map((p) => (
                <tr key={p.id}>
                  <td style={tdStyle}>
                    <div style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{p.code}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.6 }}>{p.name}</div>
                  </td>
                  {roles.map((r) => {
                    const key = `${r.id}:${p.id}`;
                    return (
                      <td key={r.id} style={{ ...tdStyle, textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={granted.has(key)}
                          disabled={busy === key}
                          onChange={() => toggle(r.id, p.id)}
                          aria-label={`${r.code} has ${p.code}`}
                          style={{ width: '1.1rem', height: '1.1rem', accentColor: 'var(--dark-green)', cursor: 'pointer' }}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

const Privileges: React.FC = () => {
  const { applications, error } = useApplications();
  const [appId, setAppId] = useState('');
  // Bumped when the privilege list changes so the matrix reloads
  const [version, setVersion] = useState(0);
  const selectedId = appId || applications[0]?.id || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <PageHeader title="Privileges" subtitle="What each app allows, and which roles get it." />
      {error && <ErrorBox>{error}</ErrorBox>}

      <div style={{ maxWidth: '320px' }}>
        <Field label="Application">
          <Select value={selectedId} onChange={setAppId} options={applications.map((a) => ({ value: a.id, label: `${a.name} (${a.code})` }))} />
        </Field>
      </div>

      {selectedId && (
        <>
          <CatalogPanel key={selectedId} table="privileges" applicationId={selectedId} title="Privileges" noun="Privilege" onChanged={() => setVersion((v) => v + 1)} />
          <RolePrivilegeMatrix applicationId={selectedId} version={version} />
        </>
      )}
    </div>
  );
};

export default Privileges;
