import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge, EmptyRow, ErrorBox, Field, Modal, MonthBars, Panel, Pill, Ring, Spinner, Table, Td, Toggle } from '../components/ui';
import { linkButtonStyle, secondaryButtonStyle } from './admin/styles';
import { CATEGORY_COLOR, PRIV, db, kbliStatus, fmt, fmtDate, fuelTone, periodLabel, toText, toneFor, useQuery, type Contract, type Evaluation, type ScoreRow, type Unit, type Vendor } from '../lib/cmt';
import { VendorForm } from './Vendors';
import { UnitForm, UnitTable } from './Units';

interface Personnel {
  id: string;
  vendor_id: string;
  name: string;
  position: string;
  phone: string | null;
  pop_cert_no: string | null;
  pop_expiry: string | null;
  trainings: Record<string, boolean>;
  is_active: boolean;
}

const TRAININGS: [string, string][] = [
  ['apd', 'APD'], ['p3k', 'P3K'], ['fatigue', 'Fatigue'], ['ikk', 'Izin Kerja Khusus'], ['darurat_apar', 'Keadaan Darurat & APAR'], ['manajemen_risiko', 'Manajemen Risiko'],
];

const TABS = ['Ringkasan', 'Kontrak', 'Unit', 'Personel / PJO', 'Evaluasi'] as const;
type Tab = typeof TABS[number];
const THIS_YEAR = new Date().getFullYear();

const byMonth = (rows: { period: string; v: number | null }[]) => {
  const s = Array(12).fill(0);
  const c = Array(12).fill(0);
  rows.forEach((r) => { if (r.v !== null) { const m = Number(r.period.slice(5, 7)) - 1; s[m] += Number(r.v); c[m]++; } });
  return s.map((x, i) => (c[i] ? x / c[i] : null));
};

const ContractForm: React.FC<{ vendorId: string; contract?: Contract | null; onClose: () => void; onSaved: () => void }> = ({ vendorId, contract, onClose, onSaved }) => {
  const [d, setD] = useState({ contract_no: contract?.contract_no ?? '', start_date: contract?.start_date ?? '', end_date: contract?.end_date ?? '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!d.contract_no || !d.start_date || !d.end_date) return setError('Nomor, tanggal mulai dan akhir wajib diisi.');
    setSaving(true);
    const payload = { vendor_id: vendorId, ...d };
    const res = contract ? await db.from('contracts').update(payload).eq('id', contract.id) : await db.from('contracts').insert(payload);
    setSaving(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  };
  return (
    <Modal title={contract ? 'Ubah kontrak' : 'Kontrak baru'} onClose={onClose}
      footer={<><button className="btn-primary" style={secondaryButtonStyle} onClick={onClose}>Batal</button><button className="btn-primary" disabled={saving} onClick={save}>Simpan</button></>}>
      {error && <ErrorBox>{error}</ErrorBox>}
      <Field label="Nomor kontrak"><input className="input-field" value={d.contract_no} onChange={(e) => setD({ ...d, contract_no: e.target.value })} placeholder="No. 0242/PPPAB-MIFA/LGLMDB/XII/2025" /></Field>
      <div className="form-grid">
        <Field label="Mulai"><input className="input-field" type="date" value={d.start_date} onChange={(e) => setD({ ...d, start_date: e.target.value })} /></Field>
        <Field label="Berakhir"><input className="input-field" type="date" value={d.end_date} onChange={(e) => setD({ ...d, end_date: e.target.value })} /></Field>
      </div>
    </Modal>
  );
};

const PersonnelForm: React.FC<{ vendorId: string; person?: Personnel | null; onClose: () => void; onSaved: () => void }> = ({ vendorId, person, onClose, onSaved }) => {
  const [d, setD] = useState({
    name: person?.name ?? '', position: person?.position ?? 'PJO', phone: person?.phone ?? '', pop_cert_no: person?.pop_cert_no ?? '',
    pop_expiry: person?.pop_expiry ?? '', trainings: person?.trainings ?? {}, is_active: person?.is_active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!d.name.trim()) return setError('Nama wajib diisi.');
    const payload = { vendor_id: vendorId, name: d.name.trim(), position: d.position || 'PJO', phone: toText(d.phone), pop_cert_no: toText(d.pop_cert_no), pop_expiry: d.pop_expiry || null, trainings: d.trainings, is_active: d.is_active };
    const res = person ? await db.from('personnel').update(payload).eq('id', person.id) : await db.from('personnel').insert(payload);
    if (res.error) return setError(res.error.message);
    onSaved();
  };
  return (
    <Modal title={person ? `Ubah ${person.name}` : 'Personel baru'} onClose={onClose} maxWidth="600px"
      footer={<><button className="btn-primary" style={secondaryButtonStyle} onClick={onClose}>Batal</button><button className="btn-primary" onClick={save}>Simpan</button></>}>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="form-grid">
        <Field label="Nama"><input className="input-field" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <Field label="Jabatan"><input className="input-field" value={d.position} onChange={(e) => setD({ ...d, position: e.target.value })} /></Field>
        <Field label="No HP"><input className="input-field" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} /></Field>
        <Field label="Sertifikat POP"><input className="input-field" value={d.pop_cert_no} onChange={(e) => setD({ ...d, pop_cert_no: e.target.value })} /></Field>
        <Field label="POP berlaku s/d"><input className="input-field" type="date" value={d.pop_expiry} onChange={(e) => setD({ ...d, pop_expiry: e.target.value })} /></Field>
      </div>
      <h3 className="form-section">Training mandatory</h3>
      <div className="form-grid">
        {TRAININGS.map(([k, l]) => (
          <Toggle key={k} checked={!!d.trainings[k]} onChange={(v) => setD({ ...d, trainings: { ...d.trainings, [k]: v } })} label={l} />
        ))}
      </div>
      <Toggle checked={d.is_active} onChange={(v) => setD({ ...d, is_active: v })} label="Masih aktif" />
    </Modal>
  );
};

const Metric: React.FC<{ label: string; value: string; color?: string; hint?: string }> = ({ label, value, color, hint }) => (
  <div style={{ padding: '0.85rem 1rem', borderRadius: '0.85rem', border: '1px solid var(--border-color)', background: 'var(--bg-color)' }}>
    <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, opacity: 0.55 }}>{label}</div>
    <div style={{ fontSize: '1.5rem', fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    {hint && <div style={{ fontSize: '0.75rem', opacity: 0.55 }}>{hint}</div>}
  </div>
);

const VendorDetail: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const canMaster = can(PRIV.MANAGE_MASTER);
  const [tab, setTab] = useState<Tab>('Ringkasan');
  const [year] = useState(THIS_YEAR);
  const [modal, setModal] = useState<null | { kind: 'vendor' } | { kind: 'contract'; row: Contract | null } | { kind: 'unit'; row: Unit | null } | { kind: 'person'; row: Personnel | null }>(null);

  const vendor = useQuery<Vendor>(() => db.from('vendors').select('*').eq('id', id).single(), [id]);
  const score = useQuery<ScoreRow[]>(() => db.rpc('vendor_scorecard', { p_year: year }), [year]);
  const contracts = useQuery<Contract[]>(() => db.from('v_contracts').select('*').eq('vendor_id', id).order('end_date', { ascending: false }), [id]);
  const units = useQuery<Unit[]>(() => db.from('units').select('*').eq('vendor_id', id).order('unit_code'), [id]);
  const people = useQuery<Personnel[]>(() => db.from('personnel').select('*').eq('vendor_id', id).order('name'), [id]);
  const evals = useQuery<Evaluation[]>(() => db.from('evaluations').select('*').eq('vendor_id', id).order('period_end', { ascending: false }), [id]);
  const monthly = useQuery<{ period: string; pa_pct: number | null; fuel_deviation_pct: number | null }[]>(
    () => db.from('v_unit_monthly').select('period, pa_pct, fuel_deviation_pct').eq('vendor_id', id).gte('period', `${year}-01-01`).lte('period', `${year}-12-31`), [id, year]);
  const qhse = useQuery<{ period: string; ohsap_pct: number | null; kplh_pct: number | null }[]>(
    () => db.from('v_qhse_monthly').select('period, ohsap_pct, kplh_pct').eq('vendor_id', id).gte('period', `${year}-01-01`).lte('period', `${year}-12-31`), [id, year]);

  const s = useMemo(() => score.data?.find((r) => r.vendor_id === id) ?? null, [score.data, id]);
  const csiByMonth = useMemo(() => byMonth((evals.data ?? []).filter((e) => e.form_code === 'CSI' && e.period_start.startsWith(String(year))).map((e) => ({ period: e.period_start, v: e.percent }))), [evals.data, year]);

  const v = vendor.data;
  if (vendor.error) return <ErrorBox>{vendor.error}</ErrorBox>;
  if (!v) return <Spinner />;
  const k = kbliStatus(v.kbli);
  const pjo = (people.data ?? []).find((p) => p.is_active && p.position.toUpperCase() === 'PJO');

  const close = () => setModal(null);
  const reloadAll = () => { close(); vendor.reload(); contracts.reload(); units.reload(); people.reload(); score.reload(); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Link to="/dashboard/vendors" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, opacity: 0.7, fontSize: '0.9rem' }}><ArrowLeft size={16} /> Semua vendor</Link>

      <section className="cmt-panel" style={{ padding: '1.5rem', display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap', background: 'linear-gradient(120deg, var(--bg-color) 45%, color-mix(in srgb, #ec4899 10%, var(--bg-color)))' }}>
        <Ring value={s?.score_360 ?? null} size={128} label="SKOR 360" />
        <div style={{ flex: 1, minWidth: '240px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span className="code-chip">{v.code}</span>
            <h1 style={{ fontSize: '1.7rem', fontWeight: 800, letterSpacing: '-0.02em' }}>{v.name}</h1>
            <Badge tone={v.is_active ? 'green' : 'gray'}>{v.is_active ? 'Aktif' : 'Nonaktif'}</Badge>
          </div>
          <p style={{ opacity: 0.65, marginTop: '0.35rem' }}>{v.business_field}{v.stakeholder ? ` · Stakeholder ${v.stakeholder}` : ''}</p>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
            <Badge tone={v.nib ? 'green' : 'gray'}>{v.nib ? `NIB ${v.nib}` : 'NIB belum ada'}</Badge>
            <Badge tone={k.tone}>{k.label}{v.kbli.length ? ` (${v.kbli.join(', ')})` : ''}</Badge>
            <Badge tone={pjo ? (pjo.pop_cert_no ? 'green' : 'amber') : 'gray'}>{pjo ? `PJO: ${pjo.name}${pjo.pop_cert_no ? ' · POP' : ' · belum POP'}` : 'PJO belum ada'}</Badge>
            {s?.cmt_category && <Pill color={CATEGORY_COLOR[s.cmt_category]}>CMT {s.cmt_category} · {fmt(s.cmt_percent)}%</Pill>}
          </div>
        </div>
        {canMaster && <button className="btn-primary" style={{ ...secondaryButtonStyle, display: 'flex', alignItems: 'center', gap: '0.4rem' }} onClick={() => setModal({ kind: 'vendor' })}><Pencil size={16} /> Ubah vendor</button>}
      </section>

      <div className="tabs" role="tablist">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'Ringkasan' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
            <Metric label="Rata-rata PA" value={`${fmt(s?.avg_pa)}%`} color={toneFor(s?.avg_pa)} hint="Target 85%" />
            <Metric label="Fuel deviasi" value={s?.avg_fuel_deviation === null || s?.avg_fuel_deviation === undefined ? '—' : `${s.avg_fuel_deviation > 0 ? '+' : ''}${fmt(s.avg_fuel_deviation)}%`} color={fuelTone(s?.avg_fuel_deviation)} hint="vs fuel index kontrak" />
            <Metric label="CSI" value={fmt(s?.avg_csi)} color={toneFor(s?.avg_csi, 85, 75)} hint={`${s?.csi_good_count ?? 0}× kategori Baik`} />
            <Metric label="OHSAP" value={`${fmt(s?.avg_ohsap)}%`} color={toneFor(s?.avg_ohsap, 95, 75)} hint="Target 95%" />
            <Metric label="KPLH" value={`${fmt(s?.avg_kplh)}%`} color={toneFor(s?.avg_kplh, 100, 75)} hint="Target 100%" />
            <Metric label="CSMS" value={`${fmt(s?.avg_csms)}%`} color={toneFor(s?.avg_csms, 96, 75)} hint="Tepat tgl 27" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
            <Panel title={`PA ${year}`} subtitle="Rata-rata semua unit vendor">{monthly.data ? <MonthBars values={byMonth(monthly.data.map((r) => ({ period: r.period, v: r.pa_pct })))} target={85} /> : <Spinner />}</Panel>
            <Panel title={`CSI ${year}`}>{evals.data ? <MonthBars values={csiByMonth} target={85} color="#a855f7" suffix="" /> : <Spinner />}</Panel>
            <Panel title={`OHSAP ${year}`}>{qhse.data ? <MonthBars values={byMonth(qhse.data.map((r) => ({ period: r.period, v: r.ohsap_pct })))} target={95} color="#ec4899" /> : <Spinner />}</Panel>
            <Panel title={`KPLH ${year}`}>{qhse.data ? <MonthBars values={byMonth(qhse.data.map((r) => ({ period: r.period, v: r.kplh_pct })))} target={100} color="#be185d" /> : <Spinner />}</Panel>
          </div>
        </>
      )}

      {tab === 'Kontrak' && (
        <Panel pad={false} title="Kontrak" action={canMaster && <button className="btn-primary" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={() => setModal({ kind: 'contract', row: null })}><Plus size={16} /> Kontrak</button>}>
          <Table head={['Nomor', 'Mulai', 'Berakhir', 'Status', '']}>
            {(contracts.data ?? []).length === 0 && <EmptyRow colSpan={5}>Belum ada kontrak.</EmptyRow>}
            {(contracts.data ?? []).map((c) => (
              <tr key={c.id}>
                <Td style={{ fontWeight: 600 }}>{c.contract_no}</Td>
                <Td>{fmtDate(c.start_date)}</Td>
                <Td>{fmtDate(c.end_date)}</Td>
                <Td><Pill color={c.status === 'Active' ? '#059669' : c.status === 'Expiring' ? '#d97706' : c.status === 'Upcoming' ? '#a855f7' : '#dc2626'}>{c.status}{c.status !== 'Expired' && c.status !== 'Upcoming' ? ` · ${c.days_left} hr` : ''}</Pill></Td>
                <Td num>{canMaster && <button style={linkButtonStyle} onClick={() => setModal({ kind: 'contract', row: c })}>Ubah</button>}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}

      {tab === 'Unit' && (
        <Panel pad={false} title="Unit alat berat" action={canMaster && <button className="btn-primary" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={() => setModal({ kind: 'unit', row: null })}><Plus size={16} /> Unit</button>}>
          {units.data ? <UnitTable units={units.data} canEdit={canMaster} onEdit={(u) => setModal({ kind: 'unit', row: u })} /> : <Spinner />}
        </Panel>
      )}

      {tab === 'Personel / PJO' && (
        <Panel pad={false} title="Struktur organisasi & training" action={canMaster && <button className="btn-primary" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={() => setModal({ kind: 'person', row: null })}><Plus size={16} /> Personel</button>}>
          <Table head={['Nama', 'Jabatan', 'POP', 'Training', '']}>
            {(people.data ?? []).length === 0 && <EmptyRow colSpan={5}>Belum ada personel. Tambahkan PJO vendor ini.</EmptyRow>}
            {(people.data ?? []).map((p) => {
              const done = TRAININGS.filter(([k]) => p.trainings[k]).length;
              return (
                <tr key={p.id} style={{ opacity: p.is_active ? 1 : 0.5 }}>
                  <Td style={{ fontWeight: 600 }}>{p.name}<div style={{ fontSize: '0.75rem', opacity: 0.55, fontWeight: 400 }}>{p.phone ?? ''}</div></Td>
                  <Td>{p.position}</Td>
                  <Td>{p.pop_cert_no ? <Pill color={p.pop_expiry && p.pop_expiry < new Date().toISOString().slice(0, 10) ? '#dc2626' : '#059669'}>{p.pop_cert_no}{p.pop_expiry ? ` · ${fmtDate(p.pop_expiry)}` : ''}</Pill> : <span style={{ opacity: 0.5 }}>Belum POP</span>}</Td>
                  <Td><Pill color={done === TRAININGS.length ? '#059669' : done ? '#d97706' : '#dc2626'}>{done}/{TRAININGS.length}</Pill></Td>
                  <Td num>{canMaster && <button style={linkButtonStyle} onClick={() => setModal({ kind: 'person', row: p })}>Ubah</button>}</Td>
                </tr>
              );
            })}
          </Table>
        </Panel>
      )}

      {tab === 'Evaluasi' && (
        <Panel pad={false} title="Riwayat evaluasi" action={<button className="btn-primary" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={() => navigate(`/dashboard/evaluations/new?vendor=${id}`)}><Plus size={16} /> Evaluasi</button>}>
          <Table head={['Form', 'Periode', 'Nilai', 'Kategori', 'Status']} align={['left', 'left', 'right', 'left', 'left']}>
            {(evals.data ?? []).length === 0 && <EmptyRow colSpan={5}>Belum ada evaluasi.</EmptyRow>}
            {(evals.data ?? []).map((e) => (
              <tr key={e.id} className="row-clickable" style={{ cursor: 'pointer' }} onClick={() => navigate(`/dashboard/evaluations/${e.id}`)}>
                <Td><Pill color={e.form_code === 'CMT' ? '#8a1538' : '#a855f7'}>{e.form_code}</Pill></Td>
                <Td>{e.form_code === 'CSI' ? periodLabel(e.period_start) : `${fmtDate(e.period_start)} – ${fmtDate(e.period_end)}`}</Td>
                <Td num style={{ fontWeight: 700 }}>{fmt(e.percent)}{e.grade ? <span style={{ opacity: 0.55, fontWeight: 400 }}> · {e.grade}</span> : null}</Td>
                <Td>{e.category ? <Pill color={CATEGORY_COLOR[e.category]}>{e.category}</Pill> : '—'}</Td>
                <Td><Badge tone={e.status === 'APPROVED' ? 'green' : e.status === 'SUBMITTED' ? 'purple' : 'gray'}>{e.status}</Badge></Td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}

      {modal?.kind === 'vendor' && <VendorForm vendor={v} onClose={close} onSaved={reloadAll} />}
      {modal?.kind === 'contract' && <ContractForm vendorId={id} contract={modal.row} onClose={close} onSaved={reloadAll} />}
      {modal?.kind === 'unit' && <UnitForm vendorId={id} unit={modal.row} onClose={close} onSaved={reloadAll} />}
      {modal?.kind === 'person' && <PersonnelForm vendorId={id} person={modal.row} onClose={close} onSaved={reloadAll} />}
    </div>
  );
};

export default VendorDetail;
