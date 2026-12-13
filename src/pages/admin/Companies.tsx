import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { ActiveBadge, EmptyRow, ErrorBox, Field, Modal, PageHeader, PrimaryButton, SearchInput, Toggle } from './ui';
import { friendlyError, linkButtonStyle, panelStyle, secondaryButtonStyle, tdStyle, thStyle } from './styles';

interface Company {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

type Draft = Omit<Company, 'id'> & { id?: string };

const EMPTY: Draft = { code: '', name: '', is_active: true };

const CompanyDialog: React.FC<{ initial: Draft; onClose: () => void; onSaved: () => void }> = ({ initial, onClose, onSaved }) => {
  const [draft, setDraft] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSave = !!draft.code.trim() && !!draft.name.trim() && !saving;

  const save = async () => {
    setSaving(true);
    setError(null);
    const row = { code: draft.code.trim().toUpperCase(), name: draft.name.trim(), is_active: draft.is_active };
    const { error: err } = draft.id
      ? await supabase.from('companies').update(row).eq('id', draft.id)
      : await supabase.from('companies').insert(row);
    setSaving(false);
    if (err) return setError(friendlyError(err));
    onSaved();
  };

  return (
    <Modal
      title={draft.id ? 'Edit Company' : 'Add Company'}
      onClose={onClose}
      footer={
        <>
          <button className="btn-primary" onClick={onClose} style={secondaryButtonStyle}>Cancel</button>
          <PrimaryButton onClick={save} disabled={!canSave}>{saving ? 'Saving...' : 'Save'}</PrimaryButton>
        </>
      }
    >
      <Field label="Code" htmlFor="company-code" hint="Short unique code, e.g. MFA">
        <input id="company-code" className="input-field" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} style={{ textTransform: 'uppercase' }} autoFocus />
      </Field>
      <Field label="Name" htmlFor="company-name">
        <input id="company-name" className="input-field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="PT. ..." />
      </Field>
      <Toggle checked={draft.is_active} onChange={(v) => setDraft({ ...draft, is_active: v })} label="Active" />
      {error && <ErrorBox>{error}</ErrorBox>}
    </Modal>
  );
};

const Companies: React.FC = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Draft | null>(null);
  // Bumped to refetch after a save
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    supabase.from('companies').select('id, code, name, is_active').order('name').then(({ data, error: err }) => {
      if (cancelled) return;
      setLoading(false);
      setError(err ? err.message : null);
      if (!err) setCompanies(data ?? []);
    });
    return () => { cancelled = true; };
  }, [version]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? companies.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)) : companies;
  }, [companies, query]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <PageHeader
        title="Companies"
        subtitle="Companies shared by every app: user employers and asset owners."
        action={<PrimaryButton onClick={() => setEditing(EMPTY)}><Plus size={18} /> Add Company</PrimaryButton>}
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search code or name..." />
      {error && <ErrorBox>{error}</ErrorBox>}

      <div style={{ ...panelStyle, padding: 0, gap: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Code</span></th>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Name</span></th>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Status</span></th>
                <th style={{ ...thStyle, textAlign: 'right' }}><span style={{ opacity: 0.6 }}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td style={{ ...tdStyle, fontWeight: 600, whiteSpace: 'nowrap' }}>{c.code}</td>
                  <td style={tdStyle}>{c.name}</td>
                  <td style={tdStyle}><ActiveBadge active={c.is_active} /></td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <button onClick={() => setEditing(c)} style={linkButtonStyle}>Edit</button>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && <EmptyRow colSpan={4}>No companies found.</EmptyRow>}
              {loading && <EmptyRow colSpan={4}>Loading...</EmptyRow>}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <CompanyDialog
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); setVersion((v) => v + 1); }}
        />
      )}
    </div>
  );
};

export default Companies;
