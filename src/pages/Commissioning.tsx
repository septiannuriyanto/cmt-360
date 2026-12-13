import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Select from '../components/Select';
import { EmptyRow, ErrorBox, Field, Modal, PageHeader, Panel, Pill, SearchInput, Spinner, Table, Td } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { linkButtonStyle, secondaryButtonStyle } from './admin/styles';
import { EQUIPMENT_TYPES, PRIV, db, fmtDate, toText, useVendorOptions } from '../lib/cmt';

interface Row {
  id: string;
  vendor_id: string | null;
  unit_id: string | null;
  owner_name: string | null;
  user_name: string | null;
  company_name: string | null;
  unit_type: string;
  reg_no: string;
  inspection_date: string;
  expiry_date: string;
  inspector: string | null;
  notes: string | null;
  status: 'Valid' | 'Expiring' | 'Expired';
  days_left: number;
}

const STATUS_COLOR = { Valid: '#059669', Expiring: '#d97706', Expired: '#dc2626' };
const PAGE = 50;

const addYear = (iso: string) => {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

const CommissioningForm: React.FC<{ row: Row | null; onClose: () => void; onSaved: () => void }> = ({ row, onClose, onSaved }) => {
  const vendors = useVendorOptions();
  const [d, setD] = useState({
    vendor_id: row?.vendor_id ?? '', owner_name: row?.owner_name ?? '', user_name: row?.user_name ?? '', unit_type: row?.unit_type ?? 'Dump Truck',
    reg_no: row?.reg_no ?? '', inspection_date: row?.inspection_date ?? '', expiry_date: row?.expiry_date ?? '', inspector: row?.inspector ?? '', notes: row?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!d.reg_no || !d.inspection_date || !d.expiry_date) return setError('No Reg, tanggal inspeksi dan tanggal expired wajib diisi.');
    if (d.expiry_date < d.inspection_date) return setError('Tanggal expired tidak boleh sebelum tanggal inspeksi.');
    const vendor = vendors.find((v) => v.id === d.vendor_id);
    const payload = { ...d, vendor_id: d.vendor_id || null, owner_name: toText(d.owner_name) ?? vendor?.name ?? null, user_name: toText(d.user_name), inspector: toText(d.inspector), notes: toText(d.notes) };
    const res = row ? await db.from('commissionings').update(payload).eq('id', row.id) : await db.from('commissionings').insert(payload);
    if (res.error) return setError(res.error.message);
    onSaved();
  };
  return (
    <Modal title={row ? `Ubah ${row.reg_no}` : 'Commissioning baru'} onClose={onClose} maxWidth="620px"
      footer={<><button className="btn-primary" style={secondaryButtonStyle} onClick={onClose}>Batal</button><button className="btn-primary" onClick={save}>Simpan</button></>}>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="form-grid">
        <div style={{ gridColumn: '1 / -1' }}>
          <Field label="Vendor" hint="Kosongkan bila perusahaan bukan vendor terdaftar, lalu isi nama perusahaan">
            <Select value={d.vendor_id} onChange={(v) => setD({ ...d, vendor_id: v })} placeholder="— bukan vendor terdaftar —" options={vendors.map((v) => ({ value: v.id, label: `${v.code} · ${v.name}` }))} />
          </Field>
        </div>
        {!d.vendor_id && <Field label="Nama perusahaan"><input className="input-field" value={d.owner_name} onChange={(e) => setD({ ...d, owner_name: e.target.value })} /></Field>}
        <Field label="User"><input className="input-field" value={d.user_name} onChange={(e) => setD({ ...d, user_name: e.target.value })} /></Field>
        <Field label="Jenis unit"><Select value={d.unit_type} onChange={(v) => setD({ ...d, unit_type: v })} options={EQUIPMENT_TYPES.includes(d.unit_type) ? EQUIPMENT_TYPES : [d.unit_type, ...EQUIPMENT_TYPES]} /></Field>
        <Field label="No Reg"><input className="input-field" value={d.reg_no} onChange={(e) => setD({ ...d, reg_no: e.target.value.toUpperCase() })} /></Field>
        <Field label="Tgl inspeksi"><input className="input-field" type="date" value={d.inspection_date} onChange={(e) => setD({ ...d, inspection_date: e.target.value, expiry_date: d.expiry_date || addYear(e.target.value) })} /></Field>
        <Field label="Tgl expired" hint="Default 1 tahun setelah inspeksi"><input className="input-field" type="date" value={d.expiry_date} onChange={(e) => setD({ ...d, expiry_date: e.target.value })} /></Field>
        <Field label="Pemeriksa"><input className="input-field" value={d.inspector} onChange={(e) => setD({ ...d, inspector: e.target.value })} /></Field>
      </div>
      <Field label="Keterangan"><input className="input-field" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} /></Field>
    </Modal>
  );
};

const Commissioning: React.FC = () => {
  const { can } = useAuth();
  const editable = can(PRIV.INPUT_QHSE);
  const [status, setStatus] = useState<'' | Row['status']>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | null | undefined>(undefined);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      let q = db.from('v_commissionings').select('*', { count: 'exact' }).order('expiry_date', { ascending: status !== 'Expired' }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (status) q = q.eq('status', status);
      const s = search.trim().replace(/[%,()]/g, '');
      if (s) q = q.or(`reg_no.ilike.%${s}%,company_name.ilike.%${s}%,unit_type.ilike.%${s}%,user_name.ilike.%${s}%`);
      q.then(({ data, count, error: e }) => {
        if (cancelled) return;
        if (e) return setError(e.message);
        setRows((data as Row[]) ?? []);
        setTotal(count ?? 0);
      });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [status, search, page, tick]);

  useEffect(() => {
    const head = { count: 'exact' as const, head: true };
    Promise.all((['Valid', 'Expiring', 'Expired'] as const).map((s) => db.from('v_commissionings').select('id', head).eq('status', s)))
      .then((res) => setCounts({ Valid: res[0].count ?? 0, Expiring: res[1].count ?? 0, Expired: res[2].count ?? 0 }));
  }, [tick]);

  return (
    <div style={fillPage}>
      <PageHeader
        title="Commissioning"
        subtitle="Data commissioning unit (No Reg) dan masa berlakunya. Status Expiring = habis dalam 30 hari."
        action={editable && <button className="btn-primary" onClick={() => setEditing(null)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Plus size={18} /> Commissioning</button>}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(0); }} placeholder="Cari No Reg, perusahaan, jenis…" />
          <div className="seg">
            {([['', 'Semua'], ['Valid', `Valid ${counts.Valid ?? ''}`], ['Expiring', `Expiring ${counts.Expiring ?? ''}`], ['Expired', `Expired ${counts.Expired ?? ''}`]] as const).map(([k, l]) => (
              <button key={k} className={status === k ? 'active' : ''} onClick={() => { setStatus(k); setPage(0); }}>{l}</button>
            ))}
          </div>
        </div>
        {!rows ? <Spinner /> : (
          <Table fill head={['No Reg', 'Jenis', 'Perusahaan', 'User', 'Inspeksi', 'Expired', 'Status', 'Pemeriksa', '']}>
            {rows.length === 0 && <EmptyRow colSpan={9}>Tidak ada data.</EmptyRow>}
            {rows.map((r) => (
              <tr key={r.id}>
                <Td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{r.reg_no}</Td>
                <Td>{r.unit_type}</Td>
                <Td>{r.company_name ?? '—'}</Td>
                <Td>{r.user_name ?? '—'}</Td>
                <Td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.inspection_date)}</Td>
                <Td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.expiry_date)}</Td>
                <Td><Pill color={STATUS_COLOR[r.status]}>{r.status}{r.status === 'Expiring' ? ` · ${r.days_left} hr` : ''}</Pill></Td>
                <Td>{r.inspector ?? '—'}</Td>
                <Td num>{editable && <button style={linkButtonStyle} onClick={() => setEditing(r)}>Ubah</button>}</Td>
              </tr>
            ))}
          </Table>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1.25rem', fontSize: '0.85rem' }}>
          <span style={{ opacity: 0.6 }}>{total ? `${page * PAGE + 1}–${Math.min(total, (page + 1) * PAGE)} dari ${total}` : ''}</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn-primary" style={{ ...secondaryButtonStyle, padding: '0.45rem 0.9rem' }} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Sebelumnya</button>
            <button className="btn-primary" style={{ ...secondaryButtonStyle, padding: '0.45rem 0.9rem' }} disabled={(page + 1) * PAGE >= total} onClick={() => setPage((p) => p + 1)}>Berikutnya</button>
          </div>
        </div>
      </Panel>
      {editing !== undefined && <CommissioningForm row={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); setTick((t) => t + 1); }} />}
    </div>
  );
};

export default Commissioning;
