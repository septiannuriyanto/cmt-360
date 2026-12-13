import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Select from '../components/Select';
import { Badge, EmptyRow, ErrorBox, PageHeader, Panel, Pill, SearchInput, Spinner, Table, Td } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { CATEGORY_COLOR, PRIV, db, fmt, fmtDate, periodLabel, useQuery, type Evaluation } from '../lib/cmt';

const THIS_YEAR = new Date().getFullYear();

const Evaluations: React.FC = () => {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [form, setForm] = useState<'' | 'CSI' | 'CMT'>('');
  const [status, setStatus] = useState('');
  const [year, setYear] = useState(String(THIS_YEAR));
  const [search, setSearch] = useState('');
  const { data, error } = useQuery<Evaluation[]>(
    () => {
      let q = db.from('evaluations').select('*, vendors(code, name)').gte('period_end', `${year}-01-01`).lte('period_start', `${year}-12-31`).order('period_end', { ascending: false }).order('created_at', { ascending: false }).limit(2000);
      if (form) q = q.eq('form_code', form);
      if (status) q = q.eq('status', status);
      return q;
    },
    [form, status, year],
  );

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (data ?? []).filter((e) => !s || (e.vendors?.name ?? '').toLowerCase().includes(s) || (e.vendors?.code ?? '').toLowerCase().includes(s));
  }, [data, search]);

  const canCreate = can(PRIV.INPUT_OPERATION) || can(PRIV.INPUT_EVALUATION);

  return (
    <div style={fillPage}>
      <PageHeader
        title="Evaluasi CSI & CMT"
        subtitle="CSI: survey kepuasan bulanan (Operation). CMT: evaluasi kinerja kontraktor MFA-FM-CMT-001 per periode."
        action={canCreate && <button className="btn-primary" onClick={() => navigate('/dashboard/evaluations/new')} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Plus size={18} /> Evaluasi baru</button>}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Cari vendor…" />
          <div className="seg">
            {([['', 'Semua'], ['CSI', 'CSI'], ['CMT', 'CMT']] as const).map(([k, l]) => <button key={k} className={form === k ? 'active' : ''} onClick={() => setForm(k)}>{l}</button>)}
          </div>
          <div style={{ width: '10rem' }}><Select value={status} onChange={setStatus} placeholder="Semua status" options={['DRAFT', 'SUBMITTED', 'APPROVED']} /></div>
          <div style={{ width: '7.5rem' }}><Select value={year} onChange={setYear} options={[THIS_YEAR - 2, THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map(String)} /></div>
          <span style={{ marginLeft: 'auto', fontSize: '0.85rem', opacity: 0.6 }}>{rows.length} evaluasi</span>
        </div>
        {!data ? <Spinner /> : (
          <Table fill head={['Vendor', 'Form', 'Periode', 'Nilai', 'Kategori', 'Status', 'Evaluator']} align={['left', 'left', 'left', 'right', 'left', 'left', 'left']}>
            {rows.length === 0 && <EmptyRow colSpan={7}>Belum ada evaluasi.</EmptyRow>}
            {rows.map((e) => (
              <tr key={e.id} className="row-clickable" style={{ cursor: 'pointer' }} onClick={() => navigate(`/dashboard/evaluations/${e.id}`)}>
                <Td><div style={{ fontWeight: 600 }}>{e.vendors?.name}</div><div style={{ fontSize: '0.72rem', opacity: 0.55 }}>{e.vendors?.code}</div></Td>
                <Td><Pill color={e.form_code === 'CMT' ? '#8a1538' : '#a855f7'}>{e.form_code}</Pill></Td>
                <Td style={{ whiteSpace: 'nowrap' }}>{e.form_code === 'CSI' ? periodLabel(e.period_start) : `${fmtDate(e.period_start)} – ${fmtDate(e.period_end)}`}</Td>
                <Td num style={{ fontWeight: 700 }}>{fmt(e.percent)}{e.form_code === 'CSI' && e.grade ? <span style={{ opacity: 0.55, fontWeight: 400 }}> · {e.grade}</span> : null}</Td>
                <Td>{e.category ? <Pill color={CATEGORY_COLOR[e.category]}>{e.category}</Pill> : '—'}</Td>
                <Td><Badge tone={e.status === 'APPROVED' ? 'green' : e.status === 'SUBMITTED' ? 'purple' : 'gray'}>{e.status}</Badge></Td>
                <Td>{e.evaluator_name ?? (e.notes === 'Import Excel' ? <span style={{ opacity: 0.5 }}>Import Excel</span> : '—')}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
};

export default Evaluations;
