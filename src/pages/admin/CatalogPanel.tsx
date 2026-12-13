import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { EmptyRow, ErrorBox, Field, Modal, PrimaryButton } from './ui';
import { friendlyError, linkButtonStyle, panelStyle, secondaryButtonStyle, tdStyle, thStyle } from './styles';

// Per-app code/name lists: app_roles, app_positions, privileges
type CatalogTable = 'app_roles' | 'app_positions' | 'privileges';

interface CatalogItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  sort_order?: number;
}

interface Draft {
  id?: string;
  code: string;
  name: string;
  extra: string;
}

interface CatalogPanelProps {
  table: CatalogTable;
  applicationId: string;
  title: string;
  // Singular, for buttons and dialog titles
  noun: string;
  // Called after any add/edit/delete so siblings (e.g. the role matrix) can reload
  onChanged?: () => void;
}

const CatalogPanel: React.FC<CatalogPanelProps> = ({ table, applicationId, title, noun, onChanged }) => {
  // Positions are ordered manually; roles and privileges carry a description instead
  const usesSortOrder = table === 'app_positions';
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  // Bumped to refetch after a change
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const columns = usesSortOrder ? 'id, code, name, sort_order' : 'id, code, name, description';
    let query = supabase.from(table).select(columns).eq('application_id', applicationId);
    query = usesSortOrder ? query.order('sort_order').order('name') : query.order('code');
    query.then(({ data, error: err }) => {
      if (cancelled) return;
      setLoading(false);
      setError(err ? err.message : null);
      if (!err) setItems((data ?? []) as unknown as CatalogItem[]);
    });
    return () => { cancelled = true; };
  }, [table, applicationId, usesSortOrder, version]);

  const reload = () => setVersion((v) => v + 1);

  const openEditor = (item?: CatalogItem) => {
    setDialogError(null);
    setEditing(item
      ? { id: item.id, code: item.code, name: item.name, extra: usesSortOrder ? String(item.sort_order ?? 0) : item.description ?? '' }
      : { code: '', name: '', extra: usesSortOrder ? String(items.length + 1) : '' });
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    setDialogError(null);
    const row = {
      code: editing.code.trim().toUpperCase(),
      name: editing.name.trim(),
      ...(usesSortOrder ? { sort_order: Number(editing.extra) || 0 } : { description: editing.extra.trim() || null }),
    };
    const { error: err } = editing.id
      ? await supabase.from(table).update(row).eq('id', editing.id)
      : await supabase.from(table).insert({ ...row, application_id: applicationId });
    setSaving(false);
    if (err) return setDialogError(friendlyError(err));
    setEditing(null);
    reload();
    onChanged?.();
  };

  const remove = async (item: CatalogItem) => {
    if (!window.confirm(`Delete ${noun.toLowerCase()} "${item.name}"? Users holding it will lose it.`)) return;
    const { error: err } = await supabase.from(table).delete().eq('id', item.id);
    if (err) return setError(friendlyError(err));
    reload();
    onChanged?.();
  };

  return (
    <section style={{ ...panelStyle, padding: 0, gap: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)' }}>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 'bold', color: 'var(--text-color)' }}>{title}</h2>
        <button onClick={() => openEditor()} style={{ ...linkButtonStyle, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <Plus size={16} /> Add {noun}
        </button>
      </div>
      {error && <div style={{ padding: '1rem 1.25rem 0' }}><ErrorBox>{error}</ErrorBox></div>}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {usesSortOrder && <th style={{ ...thStyle, width: '1%' }}><span style={{ opacity: 0.6 }}>#</span></th>}
              <th style={thStyle}><span style={{ opacity: 0.6 }}>Code</span></th>
              <th style={thStyle}><span style={{ opacity: 0.6 }}>Name</span></th>
              {!usesSortOrder && <th style={thStyle}><span style={{ opacity: 0.6 }}>Description</span></th>}
              <th style={{ ...thStyle, textAlign: 'right' }}><span style={{ opacity: 0.6 }}>Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                {usesSortOrder && <td style={{ ...tdStyle, opacity: 0.6 }}>{item.sort_order}</td>}
                <td style={{ ...tdStyle, fontWeight: 600, whiteSpace: 'nowrap' }}>{item.code}</td>
                <td style={tdStyle}>{item.name}</td>
                {!usesSortOrder && <td style={{ ...tdStyle, opacity: 0.7 }}>{item.description}</td>}
                <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button onClick={() => openEditor(item)} style={linkButtonStyle}>Edit</button>
                  <button onClick={() => remove(item)} style={{ ...linkButtonStyle, color: '#ef4444', marginLeft: '1rem' }}>Delete</button>
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 && <EmptyRow colSpan={4}>No {title.toLowerCase()} yet.</EmptyRow>}
            {loading && items.length === 0 && <EmptyRow colSpan={4}>Loading...</EmptyRow>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal
          title={`${editing.id ? 'Edit' : 'Add'} ${noun}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className="btn-primary" onClick={() => setEditing(null)} style={secondaryButtonStyle}>Cancel</button>
              <PrimaryButton onClick={save} disabled={!editing.code.trim() || !editing.name.trim() || saving}>{saving ? 'Saving...' : 'Save'}</PrimaryButton>
            </>
          }
        >
          <Field label="Code" htmlFor={`${table}-code`} hint="Uppercase, used in code and RLS (e.g. has_privilege)">
            <input id={`${table}-code`} className="input-field" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase().replace(/\s+/g, '_') })} style={{ textTransform: 'uppercase' }} autoFocus />
          </Field>
          <Field label="Name" htmlFor={`${table}-name`}>
            <input id={`${table}-name`} className="input-field" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          </Field>
          {usesSortOrder ? (
            <Field label="Sort Order" htmlFor={`${table}-extra`}>
              <input id={`${table}-extra`} className="input-field" type="number" value={editing.extra} onChange={(e) => setEditing({ ...editing, extra: e.target.value })} />
            </Field>
          ) : (
            <Field label="Description" htmlFor={`${table}-extra`}>
              <input id={`${table}-extra`} className="input-field" value={editing.extra} onChange={(e) => setEditing({ ...editing, extra: e.target.value })} />
            </Field>
          )}
          {dialogError && <ErrorBox>{dialogError}</ErrorBox>}
        </Modal>
      )}
    </section>
  );
};

export default CatalogPanel;
