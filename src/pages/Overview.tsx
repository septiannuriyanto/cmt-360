import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, CalendarClock, ChevronDown, ChevronUp, ClipboardCheck, Gauge, HardHat, Store, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import StatTile from '../components/StatTile';
import Select from '../components/Select';
import { EmptyRow, ErrorBox, MonthBars, Panel, Pill, Ring, Spinner, Table, Td } from '../components/ui';
import { CATEGORY_COLOR, db, fmt, fmtDate, fuelTone, toneFor, type Contract, type ScoreRow } from '../lib/cmt';

interface Trends {
  pa: (number | null)[];
  csi: (number | null)[];
  ohsap: (number | null)[];
}

interface Alerts {
  contracts: Contract[];
  commissioning: { id: string; reg_no: string; unit_type: string; company_name: string | null; expiry_date: string; days_left: number }[];
  expired: number;
  expiring: number;
}

const avgByMonth = (rows: { period: string; v: number | null }[]) => {
  const sums = Array(12).fill(0);
  const counts = Array(12).fill(0);
  for (const r of rows) {
    if (r.v === null || r.v === undefined) continue;
    const m = Number(r.period.slice(5, 7)) - 1;
    sums[m] += Number(r.v);
    counts[m] += 1;
  }
  return sums.map((s, i) => (counts[i] ? s / counts[i] : null));
};

const mean = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null && x !== undefined).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

type SortKey = 'name' | 'score_360' | 'avg_pa' | 'avg_fuel_deviation' | 'avg_csi' | 'avg_ohsap' | 'avg_kplh' | 'avg_csms' | 'commissioning_expired';

const THIS_YEAR = new Date().getFullYear();

// Dashboard 360: KPIs, monthly trends, the vendor scorecard and what needs attention
const Overview: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [year, setYear] = useState(THIS_YEAR);
  const [score, setScore] = useState<ScoreRow[] | null>(null);
  const [trends, setTrends] = useState<Trends | null>(null);
  const [alerts, setAlerts] = useState<Alerts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'score_360', dir: -1 });

  useEffect(() => {
    let cancelled = false;
    const y0 = `${year}-01-01`;
    const y1 = `${year}-12-31`;
    Promise.all([
      db.rpc('vendor_scorecard', { p_year: year }),
      db.from('v_unit_monthly').select('period, pa_pct').gte('period', y0).lte('period', y1).limit(5000),
      db.from('evaluations').select('period_start, percent').eq('form_code', 'CSI').neq('status', 'DRAFT').gte('period_start', y0).lte('period_start', y1).limit(5000),
      db.from('v_qhse_monthly').select('period, ohsap_pct').gte('period', y0).lte('period', y1).limit(5000),
    ]).then(([s, pa, csi, q]) => {
      if (cancelled) return;
      const err = s.error ?? pa.error ?? csi.error ?? q.error;
      if (err) return setError(err.message);
      setScore((s.data as ScoreRow[]) ?? []);
      setTrends({
        pa: avgByMonth((pa.data ?? []).map((r) => ({ period: r.period, v: r.pa_pct }))),
        csi: avgByMonth((csi.data ?? []).map((r) => ({ period: r.period_start, v: r.percent }))),
        ohsap: avgByMonth((q.data ?? []).map((r) => ({ period: r.period, v: r.ohsap_pct }))),
      });
    });
    return () => { cancelled = true; };
  }, [year]);

  useEffect(() => {
    let cancelled = false;
    const head = { count: 'exact' as const, head: true };
    Promise.all([
      db.from('v_contracts').select('id, contract_no, vendor_id, vendor_code, vendor_name, start_date, end_date, status, days_left').in('status', ['Expiring', 'Expired']).order('end_date').limit(8),
      db.from('v_commissionings').select('id, reg_no, unit_type, company_name, expiry_date, days_left').eq('status', 'Expiring').order('expiry_date').limit(8),
      db.from('v_commissionings').select('id', head).eq('status', 'Expired'),
      db.from('v_commissionings').select('id', head).eq('status', 'Expiring'),
    ]).then(([c, cm, ex, exp]) => {
      if (cancelled) return;
      const err = c.error ?? cm.error ?? ex.error ?? exp.error;
      if (err) return setError(err.message);
      setAlerts({ contracts: (c.data as Contract[]) ?? [], commissioning: cm.data ?? [], expired: ex.count ?? 0, expiring: exp.count ?? 0 });
    });
    return () => { cancelled = true; };
  }, []);

  const rows = useMemo(() => {
    if (!score) return null;
    const active = score.filter((r) => r.units > 0 || r.score_360 !== null);
    return [...active].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av === null) return 1;
      if (bv === null) return -1;
      return (typeof av === 'string' ? av.localeCompare(String(bv)) : Number(av) - Number(bv)) * sort.dir;
    });
  }, [score, sort]);

  const kpi = useMemo(() => {
    if (!score) return null;
    const withData = score.filter((r) => r.units > 0 || r.score_360 !== null);
    return {
      vendors: withData.length,
      units: score.reduce((a, r) => a + r.units, 0),
      pa: mean(withData.map((r) => r.avg_pa)),
      csi: mean(withData.map((r) => r.avg_csi)),
      ohsap: mean(withData.map((r) => r.avg_ohsap)),
      score: mean(withData.map((r) => r.score_360)),
    };
  }, [score]);

  const header = (key: SortKey, label: string) => (
    <button onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'name' ? 1 : -1 }))} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', font: 'inherit', color: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit' }}>
      {label}
      {sort.key === key && (sort.dir === 1 ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
    </button>
  );

  const name = profile?.fullName || user?.email || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <p style={{ opacity: 0.6, fontWeight: 500 }}>Halo, {name}</p>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Dashboard <span style={{ background: 'linear-gradient(100deg, #8a1538, #a855f7, #ec4899)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>360</span>
          </h1>
        </div>
        <div style={{ width: '9rem' }}>
          <Select value={String(year)} onChange={(v) => { setYear(Number(v)); setScore(null); setTrends(null); }} options={[THIS_YEAR - 2, THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map(String)} />
        </div>
      </header>

      {error && <ErrorBox>Gagal memuat dashboard: {error}</ErrorBox>}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 260px) 1fr', gap: '1rem' }} className="ov-top">
        <Panel style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', background: 'linear-gradient(160deg, #2a0a1f, #4c1d95 70%, #8a1538)', color: '#fff', border: 'none' }}>
          <div style={{ color: '#fff' }}>
            <Ring value={kpi?.score ?? null} size={150} label="SKOR 360" color="#f9a8d4" textColor="#fff" track="rgba(255,255,255,0.15)" />
          </div>
          <div style={{ textAlign: 'center', fontSize: '0.82rem', opacity: 0.8 }}>Rata-rata semua vendor {year}<br />PA · CSI · OHSAP · KPLH · CSMS · Fuel</div>
        </Panel>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
          <StatTile label="Vendor dimonitor" value={kpi?.vendors ?? null} color="#8a1538" icon={<Store size={16} />} hint="Dengan unit / data tahun ini" variant={3} onClick={() => navigate('/dashboard/vendors')} />
          <StatTile label="Unit aktif" value={kpi?.units ?? null} color="#7e22ce" icon={<Truck size={16} />} hint="Alat berat vendor" variant={0} onClick={() => navigate('/dashboard/units')} />
          <StatTile label="Rata-rata PA" value={kpi ? `${fmt(kpi.pa)}%` : null} color={toneFor(kpi?.pa ?? null)} icon={<Gauge size={16} />} hint="Target kontrak 85%" variant={1} onClick={() => navigate('/dashboard/operation')} />
          <StatTile label="Rata-rata CSI" value={kpi ? `${fmt(kpi.csi)}` : null} color="#a855f7" icon={<ClipboardCheck size={16} />} hint="A ≥ 85 · B ≥ 75 · C ≥ 60" variant={2} onClick={() => navigate('/dashboard/evaluations')} />
          <StatTile label="OHSAP" value={kpi ? `${fmt(kpi.ohsap)}%` : null} color="#ec4899" icon={<HardHat size={16} />} hint="Target 95%" variant={3} onClick={() => navigate('/dashboard/qhse')} />
          <StatTile label="Commissioning" value={alerts ? `${alerts.expired}` : null} color="#dc2626" icon={<BadgeCheck size={16} />} hint={alerts ? `expired · ${alerts.expiring} segera habis` : 'expired'} variant={0} onClick={() => navigate('/dashboard/commissioning')} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
        <Panel title="Physical Availability" subtitle="Rata-rata PA unit per bulan">
          {trends ? <MonthBars values={trends.pa} target={85} /> : <Spinner />}
        </Panel>
        <Panel title="Customer Satisfaction Index" subtitle="Rata-rata nilai CSI vendor per bulan">
          {trends ? <MonthBars values={trends.csi} target={85} color="#a855f7" suffix="" /> : <Spinner />}
        </Panel>
        <Panel title="OHSAP" subtitle="Inspeksi, OHS talk, hazob, sport, wellness, JAGA">
          {trends ? <MonthBars values={trends.ohsap} target={95} color="#ec4899" /> : <Spinner />}
        </Panel>
      </div>

      <Panel title={`Scorecard vendor ${year}`} subtitle="Klik baris untuk detail vendor. Warna: hijau sesuai target, kuning perlu perhatian, merah di bawah standar." pad={false}>
        {rows === null ? <Spinner /> : (
          <Table
            maxHeight="none"
            align={['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'left', 'left', 'right', 'right']}
            head={[header('name', 'Vendor'), 'Unit', header('avg_pa', 'PA %'), header('avg_fuel_deviation', 'Fuel Δ'), header('avg_csi', 'CSI'), header('avg_ohsap', 'OHSAP'), header('avg_kplh', 'KPLH'), header('avg_csms', 'CSMS'), 'Evaluasi CMT', 'Kontrak s/d', header('commissioning_expired', 'Comm. exp'), header('score_360', 'Skor 360')]}
          >
            {rows.length === 0 && <EmptyRow colSpan={12}>Belum ada data untuk {year}.</EmptyRow>}
            {rows.map((r) => (
              <tr key={r.vendor_id} className="row-clickable" style={{ cursor: 'pointer' }} onClick={() => navigate(`/dashboard/vendors/${r.vendor_id}`)}>
                <Td>
                  <div style={{ fontWeight: 600 }}>{r.name}</div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.55 }}>{r.code}{r.stakeholder ? ` · ${r.stakeholder}` : ''}</div>
                </Td>
                <Td num>{r.units}</Td>
                <Td num style={{ color: toneFor(r.avg_pa), fontWeight: 600 }}>{fmt(r.avg_pa)}</Td>
                <Td num style={{ color: fuelTone(r.avg_fuel_deviation), fontWeight: 600 }}>{r.avg_fuel_deviation === null ? '—' : `${r.avg_fuel_deviation > 0 ? '+' : ''}${fmt(r.avg_fuel_deviation)}%`}</Td>
                <Td num>
                  <span style={{ color: toneFor(r.avg_csi, 85, 75), fontWeight: 600 }}>{fmt(r.avg_csi)}</span>
                  {r.csi_good_count > 0 && <span style={{ fontSize: '0.72rem', opacity: 0.55 }}> · {r.csi_good_count}× Baik</span>}
                </Td>
                <Td num style={{ color: toneFor(r.avg_ohsap, 95, 75) }}>{fmt(r.avg_ohsap)}</Td>
                <Td num style={{ color: toneFor(r.avg_kplh, 100, 75) }}>{fmt(r.avg_kplh)}</Td>
                <Td num style={{ color: toneFor(r.avg_csms, 96, 75) }}>{fmt(r.avg_csms)}</Td>
                <Td>{r.cmt_category ? <Pill color={CATEGORY_COLOR[r.cmt_category]}>{r.cmt_category} · {fmt(r.cmt_percent)}%</Pill> : <span style={{ opacity: 0.45 }}>—</span>}</Td>
                <Td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>{fmtDate(r.contract_end)}</Td>
                <Td num style={{ color: r.commissioning_expired ? '#dc2626' : undefined, fontWeight: r.commissioning_expired ? 700 : 400 }}>
                  {r.commissioning_expired || '—'}{r.commissioning_expiring ? <span style={{ color: '#d97706', fontSize: '0.75rem' }}> +{r.commissioning_expiring}</span> : null}
                </Td>
                <Td num>
                  <span style={{ display: 'inline-flex', minWidth: '3rem', justifyContent: 'center', padding: '0.25rem 0.55rem', borderRadius: '0.6rem', fontWeight: 800, color: '#fff', background: r.score_360 === null ? 'var(--border-color)' : r.score_360 >= 85 ? 'linear-gradient(120deg,#7e22ce,#ec4899)' : r.score_360 >= 70 ? 'linear-gradient(120deg,#a855f7,#f472b6)' : 'linear-gradient(120deg,#8a1538,#dc2626)' }}>
                    {fmt(r.score_360, 1)}
                  </span>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
        <Panel title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}><CalendarClock size={18} color="#8a1538" /> Kontrak perlu perhatian</span>} subtitle="Habis dalam 60 hari atau sudah lewat">
          {!alerts ? <Spinner /> : alerts.contracts.length === 0 ? <p style={{ opacity: 0.6 }}>Semua kontrak aman.</p> : (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {alerts.contracts.map((c) => (
                <li key={c.id} onClick={() => navigate(`/dashboard/vendors/${c.vendor_id}`)} className="row-clickable" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.8rem', border: '1px solid var(--border-color)', borderRadius: '0.75rem' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{c.vendor_name}</div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.55, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.contract_no}</div>
                  </div>
                  <Pill color={c.status === 'Expired' ? '#dc2626' : '#d97706'}>{c.status === 'Expired' ? `Lewat ${-c.days_left} hr` : `${c.days_left} hari lagi`}</Pill>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}><AlertTriangle size={18} color="#d97706" /> Commissioning segera habis</span>} subtitle="Expired dalam 30 hari">
          {!alerts ? <Spinner /> : alerts.commissioning.length === 0 ? <p style={{ opacity: 0.6 }}>Tidak ada yang akan habis.</p> : (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {alerts.commissioning.map((c) => (
                <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.8rem', border: '1px solid var(--border-color)', borderRadius: '0.75rem' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{c.reg_no} <span style={{ fontWeight: 400, opacity: 0.6 }}>· {c.unit_type}</span></div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.55 }}>{c.company_name ?? '—'} · {fmtDate(c.expiry_date)}</div>
                  </div>
                  <Pill color="#d97706">{c.days_left} hari</Pill>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
};

export default Overview;
