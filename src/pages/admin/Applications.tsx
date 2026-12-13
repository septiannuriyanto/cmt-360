import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import CatalogPanel from './CatalogPanel';
import { type Application, useApplications } from './useApplications';
import { ActiveBadge, EmptyRow, ErrorBox, Field, Modal, PageHeader, PrimaryButton, Toggle } from './ui';
import { friendlyError, linkButtonStyle, panelStyle, secondaryButtonStyle, tdStyle, thStyle } from './styles';

type Draft = Omit<Application, 'id'> & { id?: string };

const EMPTY: Draft = { code: '', name: '', description: '', is_active: true };

const ApplicationDialog: React.FC<{ initial: Draft; onClose: () => void; onSaved: () => void }> = ({ initial, onClose, onSaved }) => {
  const [draft, setDraft] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    const row = { code: draft.code.trim().toUpperCase(), name: draft.name.trim(), description: draft.description?.trim() || null, is_active: draft.is_active };
    const { error: err } = draft.id
      ? await supabase.from('applications').update(row).eq('id', draft.id)
      : await supabase.from('applications').insert(row);
    setSaving(false);
    if (err) return setError(friendlyError(err));
    onSaved();
  };

  return (
    <Modal
      title={draft.id ? 'Edit Application' : 'Add Application'}
      onClose={onClose}
      footer={
        <>
          <button className="btn-primary" onClick={onClose} style={secondaryButtonStyle}>Cancel</button>
          <PrimaryButton onClick={save} disabled={!draft.code.trim() || !draft.name.trim() || saving}>{saving ? 'Saving...' : 'Save'}</PrimaryButton>
        </>
      }
    >
      <Field label="Code" htmlFor="app-code" hint="The app sends this as VITE_APP_CODE; changing it locks that app out until its env is updated">
        <input id="app-code" className="input-field" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase().replace(/\s+/g, '_') })} style={{ textTransform: 'uppercase' }} autoFocus />
      </Field>
      <Field label="Name" htmlFor="app-name">
        <input id="app-name" className="input-field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </Field>
      <Field label="Description" htmlFor="app-description">
        <input id="app-description" className="input-field" value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
      </Field>
      <Toggle checked={draft.is_active} onChange={(v) => setDraft({ ...draft, is_active: v })} label="Active (inactive apps reject every login)" />
      {error && <ErrorBox>{error}</ErrorBox>}
    </Modal>
  );
};

const Applications: React.FC = () => {
  const { applications, loading, error, reload } = useApplications();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = applications.find((a) => a.id === selectedId) ?? applications[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <PageHeader
        title="Applications"
        subtitle="Apps sharing this database, with their roles and positions."
        action={<PrimaryButton onClick={() => setEditing(EMPTY)}><Plus size={18} /> Add Application</PrimaryButton>}
      />
      {error && <ErrorBox>{error}</ErrorBox>}

      <div style={{ ...panelStyle, padding: 0, gap: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Code</span></th>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Name</span></th>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Description</span></th>
                <th style={thStyle}><span style={{ opacity: 0.6 }}>Status</span></th>
                <th style={{ ...thStyle, textAlign: 'right' }}><span style={{ opacity: 0.6 }}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {applications.map((a) => {
                const isSelected = a.id === selected?.id;
                return (
                  <tr
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    aria-selected={isSelected}
                    style={{ cursor: 'pointer', backgroundColor: isSelected ? 'color-mix(in srgb, var(--primary-color) 10%, var(--bg-color))' : undefined }}
                  >
                    <td style={{ ...tdStyle, fontWeight: 600, whiteSpace: 'nowrap', boxShadow: isSelected ? 'inset 3px 0 0 var(--primary-color)' : undefined }}>{a.code}</td>
                    <td style={tdStyle}>{a.name}</td>
                    <td style={{ ...tdStyle, opacity: 0.7 }}>{a.description}</td>
                    <td style={tdStyle}><ActiveBadge active={a.is_active} /></td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      <button onClick={(e) => { e.stopPropagation(); setEditing(a); }} style={linkButtonStyle}>Edit</button>
                    </td>
                  </tr>
                );
              })}
              {!loading && applications.length === 0 && <EmptyRow colSpan={5}>No applications yet.</EmptyRow>}
              {loading && <EmptyRow colSpan={5}>Loading...</EmptyRow>}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginTop: '0.5rem' }}>
            {selected.name} <span style={{ opacity: 0.5, fontWeight: 500 }}>({selected.code})</span>
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
            <CatalogPanel key={`roles-${selected.id}`} table="app_roles" applicationId={selected.id} title="Roles" noun="Role" />
            <CatalogPanel key={`positions-${selected.id}`} table="app_positions" applicationId={selected.id} title="Positions" noun="Position" />
          </div>
        </>
      )}

      {editing && (
        <ApplicationDialog
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
    </div>
  );
};

export default Applications;
