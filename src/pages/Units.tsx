import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Select from '../components/Select';
import { Badge, EmptyRow, ErrorBox, Field, Modal, PageHeader, Panel, SearchInput, Spinner, Table, Td, Toggle } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { linkButtonStyle, secondaryButtonStyle } from './admin/styles';
import { EQUIPMENT_TYPES, MAX_UNIT_AGE as MAX_AGE, PRIV, db, fmt, rupiah, toNum, toText, unitAge, useQuery, useVendorOptions, type Unit } from '../lib/cmt';


// Add / edit a heavy-equipment unit
export const UnitForm: React.FC<{ unit?: Unit | null; vendorId?: string; onClose: () => void; onSaved: () => void }> = ({ unit, vendorId, onClose, onSaved }) => {
  const vendors = useVendorOptions();
  const [d, setD] = useState({
    vendor_id: unit?.vendor_id ?? vendorId ?? '',
    unit_code: unit?.unit_code ?? '',
    equipment_type: unit?.equipment_type ?? 'Dump Truck',
    brand: unit?.brand ?? '',
    model: unit?.model ?? '',
    year_made: unit?.year_made?.toString() ?? '',
    min_charge_hours: unit?.min_charge_hours?.toString() ?? '',
    rental_rate: unit?.rental_rate?.toString() ?? '',
    fuel_ratio_target: unit?.fuel_ratio_target?.toString() ?? '',
    notes: unit?.notes ?? '',
    is_active: unit?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof d, v: string | boolean) => setD((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!d.vendor_id || !d.unit_code.trim()) return setError('Vendor dan Unit ID wajib diisi.');
    setSaving(true);
    setError(null);
    const payload = {
      vendor_id: d.vendor_id, unit_code: d.unit_code.trim().toUpperCase(), equipment_type: d.equipment_type,
      brand: toText(d.brand), model: toText(d.model), year_made: toNum(d.year_made), min_charge_hours: toNum(d.min_charge_hours),
      rental_rate: toNum(d.rental_rate), fuel_ratio_target: toNum(d.fuel_ratio_target), notes: toText(d.notes), is_active: d.is_active,
    };
    const res = unit ? await db.from('units').update(payload).eq('id', unit.id) : await db.from('units').insert(payload);
    setSaving(false);
    if (res.error) return setError(res.error.code === '23505' ? 'Unit ID sudah terdaftar.' : res.error.message);
    onSaved();
  };

  const input = (k: keyof typeof d, label: string, type = 'text', hint?: string) => (
    <Field label={label} hint={hint}>
      <input className="input-field" type={type} step="any" value={d[k] as string} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );

  return (
    <Modal title={unit ? `Ubah unit ${unit.unit_code}` : 'Unit baru'} onClose={onClose} maxWidth="640px"
      footer={<>
        <button className="btn-primary" style={secondaryButtonStyle} onClick={onClose}>Batal</button>
        <button className="btn-primary" disabled={saving} onClick={save}>{saving ? 'Menyimpan…' : 'Simpan'}</button>
      </>}>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="form-grid">
        <div style={{ gridColumn: '1 / -1' }}>
          <Field label="Vendor"><Select value={d.vendor_id} onChange={(v) => set('vendor_id', v)} placeholder="Pilih vendor" options={vendors.map((v) => ({ value: v.id, label: `${v.code} · ${v.name}` }))} /></Field>
        </div>
        {input('unit_code', 'Unit ID', 'text', 'mis. PS-DT01')}
        <Field label="Jenis alat"><Select value={d.equipment_type} onChange={(v) => set('equipment_type', v)} options={EQUIPMENT_TYPES} /></Field>
        {input('brand', 'Merk')}
        {input('model', 'Type / model')}
        {input('year_made', 'Tahun pembuatan', 'number', `Standar maksimum ${MAX_AGE} tahun`)}
        {input('fuel_ratio_target', 'Fuel index (L/HM)', 'number', 'Sesuai kontrak')}
        {input('min_charge_hours', 'Minimum charge (jam)', 'number')}
        {input('rental_rate', 'Harga sewa / jam (Rp)', 'number')}
      </div>
      <Field label="Catatan"><textarea className="input-field" rows={2} value={d.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      <Toggle checked={d.is_active} onChange={(v) => set('is_active', v)} label="Unit aktif" />
    </Modal>
  );
};

export const UnitTable: React.FC<{ units: Unit[]; showVendor?: boolean; canEdit: boolean; onEdit: (u: Unit) => void; fill?: boolean }> = ({ units, showVendor, canEdit, onEdit, fill }) => {
  const navigate = useNavigate();
  const head = ['Unit ID', ...(showVendor ? ['Vendor'] : []), 'Jenis', 'Merk / type', 'Tahun', 'Fuel index', 'Sewa / jam', 'Status', ''];
  return (
    <Table fill={fill} head={head} align={['left', ...(showVendor ? ['left' as const] : []), 'left', 'left', 'right', 'right', 'right', 'left', 'right']}>
      {units.length === 0 && <EmptyRow colSpan={head.length}>Belum ada unit.</EmptyRow>}
      {units.map((u) => {
        const age = unitAge(u.year_made);
        return (
          <tr key={u.id}>
            <Td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{u.unit_code}</Td>
            {showVendor && (
              <Td>
                <button style={{ ...linkButtonStyle, textAlign: 'left' }} onClick={() => navigate(`/dashboard/vendors/${u.vendor_id}`)}>{u.vendors?.name ?? '—'}</button>
              </Td>
            )}
            <Td>{u.equipment_type}</Td>
            <Td>{[u.brand, u.model].filter(Boolean).join(' · ') || '—'}</Td>
            <Td num>
              {u.year_made ?? '—'}
              {age !== null && <div style={{ fontSize: '0.72rem', color: age > 10 ? '#dc2626' : age > MAX_AGE ? '#d97706' : '#059669' }}>{age} th</div>}
            </Td>
            <Td num>{fmt(u.fuel_ratio_target)}</Td>
            <Td num style={{ whiteSpace: 'nowrap' }}>{rupiah(u.rental_rate)}</Td>
            <Td><Badge tone={u.is_active ? 'green' : 'gray'}>{u.is_active ? 'Aktif' : 'Nonaktif'}</Badge></Td>
            <Td num>{canEdit && <button style={linkButtonStyle} onClick={() => onEdit(u)}>Ubah</button>}</Td>
          </tr>
        );
      })}
    </Table>
  );
};

const Units: React.FC = () => {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [editing, setEditing] = useState<Unit | null | undefined>(undefined);
  const { data, error, reload } = useQuery<Unit[]>(() => db.from('units').select('*, vendors(code, name)').order('unit_code'));

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((u) => (!type || u.equipment_type === type) &&
      (!q || u.unit_code.toLowerCase().includes(q) || (u.vendors?.name ?? '').toLowerCase().includes(q) || (u.model ?? '').toLowerCase().includes(q)));
  }, [data, search, type]);

  const types = useMemo(() => [...new Set((data ?? []).map((u) => u.equipment_type))].sort(), [data]);

  return (
    <div style={fillPage}>
      <PageHeader
        title="Unit Alat Berat"
        subtitle="Database unit vendor: umur alat, fuel index kontrak, dan harga sewa."
        action={can(PRIV.MANAGE_MASTER) && (
          <button className="btn-primary" onClick={() => setEditing(null)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Plus size={18} /> Unit baru</button>
        )}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Cari unit ID, vendor, model…" />
          <div style={{ width: '13rem' }}><Select value={type} onChange={setType} placeholder="Semua jenis" options={types} /></div>
          <span style={{ marginLeft: 'auto', fontSize: '0.85rem', opacity: 0.6 }}>{rows.length} unit</span>
        </div>
        {!data ? <Spinner /> : <UnitTable fill units={rows} showVendor canEdit={can(PRIV.MANAGE_MASTER)} onEdit={setEditing} />}
      </Panel>
      {editing !== undefined && <UnitForm unit={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); reload(); }} />}
    </div>
  );
};

export default Units;
