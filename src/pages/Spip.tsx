import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Select from '../components/Select';
import { EmptyRow, ErrorBox, Field, Modal, PageHeader, Panel, Pill, SearchInput, Spinner, Table, Td } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { linkButtonStyle, secondaryButtonStyle } from './admin/styles';
import { PRIV, db, fmtDate, toText, useVendorOptions } from '../lib/cmt';

const CATEGORIES = ['Sarana', 'Prasarana', 'Instalasi', 'Peralatan'];
const PAGE = 50;

interface Row {
  id: string;
  vendor_id: string | null;
  owner_name: string | null;
  category: string;
  sub_category: string | null;
  spip_type: string | null;
  spip_code: string;
  brand: string | null;
  model: string | null;
  location: string | null;
  pic_name: string | null;
  last_status: string | null;
  maintenance_period: string | null;
  maintenance_scheduled: string | null;
  maintenance_actual: string | null;
  maintenance_result: string | null;
  next_maintenance: string | null;
  test_date: string | null;
  test_result: 'Layak' | 'Tidak Layak' | null;
}

const FIELDS: { key: keyof Row; label: string; type?: string }[] = [
  { key: 'sub_category', label: 'Sub kategori' }, { key: 'spip_type', label: 'Jenis SPIP' }, { key: 'brand', label: 'Merk' }, { key: 'model', label: 'Type' },
  { key: 'location', label: 'Lokasi' }, { key: 'pic_name', label: 'PIC pemeliharaan' }, { key: 'last_status', label: 'Status / kondisi terakhir' },
  { key: 'maintenance_period', label: 'Periode pemeliharaan' }, { key: 'maintenance_scheduled', label: 'Jadwal pemeliharaan', type: 'date' },
  { key: 'maintenance_actual', label: 'Aktual pemeliharaan', type: 'date' }, { key: 'maintenance_result', label: 'Hasil pemeliharaan' },
  { key: 'next_maintenance', label: 'Pemeliharaan berikutnya', type: 'date' }, { key: 'test_date', label: 'Pengujian kelayakan', type: 'date' },
];

const SpipForm: React.FC<{ row: Row | null; onClose: () => void; onSaved: () => void }> = ({ row, onClose, onSaved }) => {
  const vendors = useVendorOptions();
  const [d, setD] = useState<Record<string, string>>(() => Object.fromEntries(
    ['vendor_id', 'owner_name', 'category', 'spip_code', 'test_result', ...FIELDS.map((f) => f.key)].map((k) => [k, (row?.[k as keyof Row] as string | null) ?? (k === 'category' ? 'Sarana' : '')]),
  ));
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!d.spip_code.trim()) return setError('Nama / ID SPIP wajib diisi.');
    const payload = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, k === 'category' ? v : toText(v)]));
    const res = row ? await db.from('spip_records').update(payload).eq('id', row.id) : await db.from('spip_records').insert(payload);
    if (res.error) return setError(res.error.message);
    onSaved();
  };
  return (
    <Modal title={row ? `Ubah ${row.spip_code}` : 'SPIP baru'} onClose={onClose} maxWidth="760px"
      footer={<><button className="btn-primary" style={secondaryButtonStyle} onClick={onClose}>Batal</button><button className="btn-primary" onClick={save}>Simpan</button></>}>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="form-grid">
        <Field label="Vendor"><Select value={d.vendor_id} onChange={(v) => setD({ ...d, vendor_id: v })} placeholder="— MIFA / lainnya —" options={vendors.map((v) => ({ value: v.id, label: `${v.code} · ${v.name}` }))} /></Field>
        <Field label="Perusahaan / divisi"><input className="input-field" value={d.owner_name} onChange={(e) => setD({ ...d, owner_name: e.target.value })} /></Field>
        <Field label="Kategori (Kepmen 1827)"><Select value={d.category} onChange={(v) => setD({ ...d, category: v })} options={CATEGORIES} /></Field>
        <Field label="Nama / ID SPIP"><input className="input-field" value={d.spip_code} onChange={(e) => setD({ ...d, spip_code: e.target.value })} /></Field>
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label}><input className="input-field" type={f.type ?? 'text'} value={d[f.key]} onChange={(e) => setD({ ...d, [f.key]: e.target.value })} /></Field>
        ))}
        <Field label="Hasil pengujian"><Select value={d.test_result} onChange={(v) => setD({ ...d, test_result: v })} placeholder="—" options={['Layak', 'Tidak Layak']} /></Field>
      </div>
    </Modal>
  );
};

const Spip: React.FC = () => {
  const { can } = useAuth();
  const editable = can(PRIV.INPUT_QHSE);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | null | undefined>(undefined);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      let q = db.from('spip_records').select('*', { count: 'exact' }).order('next_maintenance', { ascending: true, nullsFirst: false }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (category) q = q.eq('category', category);
      const s = search.trim().replace(/[%,()]/g, '');
      if (s) q = q.or(`spip_code.ilike.%${s}%,owner_name.ilike.%${s}%,spip_type.ilike.%${s}%,location.ilike.%${s}%`);
      q.then(({ data, count, error: e }) => {
        if (cancelled) return;
        if (e) return setError(e.message);
        setRows((data as Row[]) ?? []);
        setTotal(count ?? 0);
      });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [category, search, page, tick]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div style={fillPage}>
      <PageHeader
        title="SPIP"
        subtitle="Sarana, Prasarana, Instalasi dan Peralatan: jadwal pemeliharaan dan pengujian kelayakan."
        action={editable && <button className="btn-primary" onClick={() => setEditing(null)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Plus size={18} /> SPIP</button>}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(0); }} placeholder="Cari ID, perusahaan, jenis, lokasi…" />
          <div className="seg">
            {['', ...CATEGORIES].map((c) => <button key={c} className={category === c ? 'active' : ''} onClick={() => { setCategory(c); setPage(0); }}>{c || 'Semua'}</button>)}
          </div>
        </div>
        {!rows ? <Spinner /> : (
          <Table fill head={['ID SPIP', 'Kategori', 'Jenis', 'Perusahaan', 'Lokasi', 'Status', 'Pemeliharaan berikutnya', 'Uji kelayakan', '']}>
            {rows.length === 0 && <EmptyRow colSpan={9}>Tidak ada data.</EmptyRow>}
            {rows.map((r) => (
              <tr key={r.id}>
                <Td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{r.spip_code}</Td>
                <Td>{r.category}<div style={{ fontSize: '0.72rem', opacity: 0.55 }}>{r.sub_category ?? ''}</div></Td>
                <Td>{r.spip_type ?? '—'}<div style={{ fontSize: '0.72rem', opacity: 0.55 }}>{[r.brand, r.model].filter(Boolean).join(' ')}</div></Td>
                <Td>{r.owner_name ?? '—'}</Td>
                <Td>{r.location ?? '—'}</Td>
                <Td>{r.last_status ?? '—'}</Td>
                <Td style={{ whiteSpace: 'nowrap', color: r.next_maintenance && r.next_maintenance < today ? '#dc2626' : undefined, fontWeight: r.next_maintenance && r.next_maintenance < today ? 700 : 400 }}>{fmtDate(r.next_maintenance)}</Td>
                <Td>{r.test_result ? <Pill color={r.test_result === 'Layak' ? '#059669' : '#dc2626'}>{r.test_result}</Pill> : '—'}<div style={{ fontSize: '0.72rem', opacity: 0.55 }}>{r.test_date ? fmtDate(r.test_date) : ''}</div></Td>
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
      {editing !== undefined && <SpipForm row={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); setTick((t) => t + 1); }} />}
    </div>
  );
};

export default Spip;
