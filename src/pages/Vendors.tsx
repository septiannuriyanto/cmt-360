import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Select from '../components/Select';
import { Badge, EmptyRow, ErrorBox, Field, Modal, PageHeader, Panel, SearchInput, Spinner, Table, Td, Toggle } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { secondaryButtonStyle } from './admin/styles';
import { PRIV, db, fmtDate, kbliStatus, toText, useQuery, type Vendor } from '../lib/cmt';

const LEGAL_FORMS = ['PT', 'CV', 'BUMG', 'Koperasi', 'Lainnya'];

type VendorDraft = Omit<Vendor, 'id' | 'kbli'> & { id?: string; kbli: string };

const emptyVendor: VendorDraft = {
  code: '', name: '', legal_form: 'CV', business_field: 'Sewa Alat Berat', stakeholder: null, address: null, email: null,
  director_name: null, director_phone: null, akta_no: null, akta_date: null, ahu_no: null, ahu_date: null, nib: null, nib_date: null,
  kbli: '', npwp: null, sppkp: null, bank_name: null, bank_account: null, is_active: true, notes: null,
};

// Add / edit a vendor, including its legal documents (Database Perusahaan)
export const VendorForm: React.FC<{ vendor?: Vendor | null; onClose: () => void; onSaved: (id: string) => void }> = ({ vendor, onClose, onSaved }) => {
  const [d, setD] = useState<VendorDraft>(vendor ? { ...vendor, kbli: vendor.kbli.join(', ') } : emptyVendor);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof VendorDraft>(k: K, v: VendorDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  const text = (k: keyof VendorDraft, label: string, type = 'text', hint?: string) => (
    <Field label={label} hint={hint}>
      <input className="input-field" type={type} value={(d[k] as string | null) ?? ''} onChange={(e) => set(k, (type === 'date' ? e.target.value || null : e.target.value) as never)} />
    </Field>
  );

  const save = async () => {
    if (!d.code.trim() || !d.name.trim()) return setError('Kode dan nama vendor wajib diisi.');
    setSaving(true);
    setError(null);
    const { id, ...rest } = d;
    const row = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, typeof v === 'string' && k !== 'business_field' ? toText(v) : v]));
    const payload = { ...row, code: d.code.trim().toUpperCase(), name: d.name.trim(), kbli: d.kbli.split(/[,\s]+/).filter(Boolean) };
    const res = id
      ? await db.from('vendors').update(payload).eq('id', id).select('id').single()
      : await db.from('vendors').insert(payload).select('id').single();
    setSaving(false);
    if (res.error) return setError(res.error.code === '23505' ? 'Kode vendor sudah dipakai.' : res.error.message);
    onSaved(res.data.id);
  };

  return (
    <Modal
      title={vendor ? `Ubah ${vendor.name}` : 'Vendor baru'}
      onClose={onClose}
      maxWidth="760px"
      footer={<>
        <button className="btn-primary" style={secondaryButtonStyle} onClick={onClose}>Batal</button>
        <button className="btn-primary" disabled={saving} onClick={save}>{saving ? 'Menyimpan…' : 'Simpan'}</button>
      </>}
    >
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="form-grid">
        <Field label="Kode" hint="Singkatan unik, mis. PS, PCB, BM">
          <input className="input-field" value={d.code} onChange={(e) => set('code', e.target.value.toUpperCase())} maxLength={8} />
        </Field>
        <Field label="Bentuk usaha"><Select value={d.legal_form ?? ''} onChange={(v) => set('legal_form', v)} options={LEGAL_FORMS} /></Field>
        <div style={{ gridColumn: '1 / -1' }}>{text('name', 'Nama vendor')}</div>
        {text('business_field', 'Bidang usaha / pekerjaan')}
        {text('stakeholder', 'Stakeholder / desa')}
        {text('director_name', 'Direktur')}
        {text('email', 'Email perusahaan', 'email')}
        <div style={{ gridColumn: '1 / -1' }}>{text('address', 'Alamat')}</div>
      </div>
      <h3 className="form-section">Legalitas & perizinan</h3>
      <div className="form-grid">
        {text('nib', 'NIB RBA')}
        {text('nib_date', 'Tgl terbit NIB', 'date')}
        {text('kbli', 'KBLI', 'text', 'Pisahkan dengan koma. Wajib: 77395 & 78101')}
        {text('sppkp', 'SPPKP')}
        {text('akta_no', 'Akta pendirian')}
        {text('akta_date', 'Tanggal akta', 'date')}
        {text('ahu_no', 'No. AHU')}
        {text('ahu_date', 'Tgl terbit AHU', 'date')}
        {text('npwp', 'NPWP')}
        {text('bank_name', 'Bank')}
        {text('bank_account', 'No. rekening')}
        {text('director_phone', 'No HP direktur', 'tel')}
      </div>
      <Field label="Catatan"><textarea className="input-field" rows={2} value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></Field>
      <Toggle checked={d.is_active} onChange={(v) => set('is_active', v)} label="Vendor aktif" />
    </Modal>
  );
};


interface VendorRow extends Vendor {
  units: { count: number }[];
  contracts: { end_date: string }[];
}

const Vendors: React.FC = () => {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [editing, setEditing] = useState<Vendor | null | undefined>(undefined);
  const { data, error, reload } = useQuery<VendorRow[]>(
    () => db.from('vendors').select('*, units(count), contracts(end_date)').order('name'),
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((v) =>
      (status === 'all' || (status === 'active') === v.is_active) &&
      (!q || v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q) || (v.stakeholder ?? '').toLowerCase().includes(q)));
  }, [data, search, status]);

  return (
    <div style={fillPage}>
      <PageHeader
        title="Vendor"
        subtitle="Database vendor lokal: legalitas, kontrak, dan jumlah unit."
        action={can(PRIV.MANAGE_MASTER) && (
          <button className="btn-primary" onClick={() => setEditing(null)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Plus size={18} /> Vendor baru</button>
        )}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Cari nama, kode, stakeholder…" />
          <div className="seg">
            {[['active', 'Aktif'], ['inactive', 'Nonaktif'], ['all', 'Semua']].map(([k, l]) => (
              <button key={k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{l}</button>
            ))}
          </div>
          <span style={{ marginLeft: 'auto', fontSize: '0.85rem', opacity: 0.6 }}>{rows.length} vendor</span>
        </div>
        {!data ? <Spinner /> : (
          <Table fill head={['Vendor', 'Stakeholder', 'Legalitas', 'Unit', 'Kontrak s/d', 'Status']} align={['left', 'left', 'left', 'right', 'left', 'left']}>
            {rows.length === 0 && <EmptyRow colSpan={6}>Tidak ada vendor.</EmptyRow>}
            {rows.map((v) => {
              const k = kbliStatus(v.kbli);
              const end = v.contracts.map((c) => c.end_date).sort().pop() ?? null;
              return (
                <tr key={v.id} className="row-clickable" style={{ cursor: 'pointer' }} onClick={() => navigate(`/dashboard/vendors/${v.id}`)}>
                  <Td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                      <span className="code-chip">{v.code}</span>
                      <div>
                        <div style={{ fontWeight: 600 }}>{v.name}</div>
                        <div style={{ fontSize: '0.75rem', opacity: 0.55 }}>{v.business_field}</div>
                      </div>
                    </div>
                  </Td>
                  <Td>{v.stakeholder ?? '—'}</Td>
                  <Td><div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}><Badge tone={v.nib ? 'green' : 'gray'}>{v.nib ? 'NIB RBA' : 'NIB belum ada'}</Badge><Badge tone={k.tone}>{k.label}</Badge></div></Td>
                  <Td num>{v.units[0]?.count ?? 0}</Td>
                  <Td style={{ whiteSpace: 'nowrap' }}>{fmtDate(end)}</Td>
                  <Td><Badge tone={v.is_active ? 'green' : 'gray'}>{v.is_active ? 'Aktif' : 'Nonaktif'}</Badge></Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>
      {editing !== undefined && (
        <VendorForm vendor={editing} onClose={() => setEditing(undefined)} onSaved={(id) => { setEditing(undefined); reload(); navigate(`/dashboard/vendors/${id}`); }} />
      )}
    </div>
  );
};

export default Vendors;
