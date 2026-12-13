import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { EmptyRow, ErrorBox, PageHeader, Panel, SaveBar, SearchInput, Spinner, Table, Td } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { PRIV, db, fmt, monthKey, periodLabel, periodOf, toNum, toneFor } from '../lib/cmt';

const OHSAP = [
  { key: 'ohsap_inspection', label: 'Inspeksi' },
  { key: 'ohsap_ohs_talk', label: 'OHS Talk' },
  { key: 'ohsap_hazob', label: 'Hazob' },
  { key: 'ohsap_sport', label: 'Sport' },
  { key: 'ohsap_wellness', label: 'Wellness' },
  { key: 'ohsap_jaga', label: 'JAGA' },
] as const;
const OTHER = [
  { key: 'kplh_pct', label: 'KPLH %' },
  { key: 'csms_pct', label: 'CSMS %' },
  { key: 'hai_doc_pct', label: 'Hai doc %' },
  { key: 'incidents', label: 'Insiden' },
] as const;
const ALL = [...OHSAP, ...OTHER];
type Key = typeof ALL[number]['key'] | 'csms_submitted_on' | 'b3_waste_submitted';
type Values = Record<Key, string>;

const blank = (): Values => Object.fromEntries([...ALL.map((f) => f.key), 'csms_submitted_on', 'b3_waste_submitted'].map((k) => [k, ''])) as Values;

// Monthly grid for QHSE: OHSAP components, KPLH, CSMS, limbah B3 per vendor
const QhseInput: React.FC = () => {
  const { can } = useAuth();
  const editable = can(PRIV.INPUT_QHSE);
  const [month, setMonth] = useState(monthKey(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)));
  const [vendors, setVendors] = useState<{ id: string; code: string; name: string }[] | null>(null);
  const [values, setValues] = useState<Record<string, Values>>({});
  const [original, setOriginal] = useState<Record<string, Values>>({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      db.from('vendors').select('id, code, name').eq('is_active', true).order('name'),
      db.from('qhse_monthly').select('*').eq('period', periodOf(month)),
    ]).then(([v, q]) => {
      if (cancelled) return;
      if (v.error || q.error) return setError((v.error ?? q.error)!.message);
      const vals: Record<string, Values> = {};
      for (const vendor of v.data ?? []) vals[vendor.id] = blank();
      for (const row of q.data ?? []) {
        const b = blank();
        (Object.keys(b) as Key[]).forEach((k) => { b[k] = row[k] === null || row[k] === undefined ? '' : String(row[k]); });
        vals[row.vendor_id] = b;
      }
      setVendors(v.data ?? []);
      setValues(vals);
      setOriginal(structuredClone(vals));
    });
    return () => { cancelled = true; };
  }, [month]);

  const dirtyIds = useMemo(() => Object.keys(values).filter((id) => JSON.stringify(values[id]) !== JSON.stringify(original[id])), [values, original]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (vendors ?? []).filter((v) => !q || v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q));
  }, [vendors, search]);
  const set = (id: string, k: Key, v: string) => setValues((p) => ({ ...p, [id]: { ...p[id], [k]: v } }));

  const save = async () => {
    const payload: Record<string, string | number | boolean | null>[] = dirtyIds.map((id) => {
      const v = values[id];
      return {
        vendor_id: id,
        period: periodOf(month),
        ...Object.fromEntries(ALL.map((f) => [f.key, toNum(v[f.key])])),
        incidents: toNum(v.incidents) ?? 0,
        csms_submitted_on: v.csms_submitted_on || null,
        b3_waste_submitted: v.b3_waste_submitted === '' ? null : v.b3_waste_submitted === 'true',
      };
    });
    const bad = payload.find((p) => ALL.some((f) => f.key !== 'incidents' && p[f.key] !== null && (Number(p[f.key]) < 0 || Number(p[f.key]) > 100)));
    if (bad) return setError('Nilai persentase harus di antara 0 dan 100.');
    setSaving(true);
    setError(null);
    const { error: e } = await db.from('qhse_monthly').upsert(payload, { onConflict: 'vendor_id,period' });
    setSaving(false);
    if (e) return setError(e.message);
    setOriginal(structuredClone(values));
    setMessage(`${payload.length} vendor tersimpan untuk ${periodLabel(periodOf(month))}.`);
  };

  const cell = (id: string, k: Key, v: Values) => (
    <Td key={k} style={{ padding: '0.45rem 0.35rem' }}>
      <input className={`cell-input${v[k] !== original[id]?.[k] ? ' is-dirty' : ''}`} inputMode="decimal" value={v[k]} disabled={!editable} onChange={(e) => set(id, k, e.target.value)} style={{ minWidth: '3.8rem' }} />
    </Td>
  );

  return (
    <div style={fillPage}>
      <PageHeader
        title="QHSE Bulanan"
        subtitle="Pencapaian OHSAP per komponen (0-100%), KPLH, CSMS (jatuh tempo tgl 27), Hai doc dan penyerahan limbah B3."
        action={<input type="month" className="input-field" style={{ width: '12rem' }} value={month} onChange={(e) => { if (e.target.value) { setMonth(e.target.value); setVendors(null); setMessage(null); } }} />}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      {!editable && <ErrorBox>Anda hanya bisa melihat. Input butuh privilege INPUT_QHSE.</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Cari vendor…" />
          <span style={{ marginLeft: 'auto', fontSize: '0.85rem', opacity: 0.6 }}>{periodLabel(periodOf(month))} · {rows.length} vendor</span>
        </div>
        {!vendors ? <Spinner /> : (
          <Table fill head={['Vendor', ...OHSAP.map((f) => f.label), 'OHSAP', ...OTHER.map((f) => f.label), 'CSMS submit', 'Limbah B3']} align={['left', ...Array(13).fill('right'), 'left', 'left'] as ('left' | 'right')[]}>
            {rows.length === 0 && <EmptyRow colSpan={14}>Tidak ada vendor aktif.</EmptyRow>}
            {rows.map((vendor) => {
              const v = values[vendor.id] ?? blank();
              const parts = OHSAP.map((f) => toNum(v[f.key])).filter((x): x is number => x !== null);
              const ohsap = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
              const late = v.csms_submitted_on ? Math.round((new Date(v.csms_submitted_on).getTime() - new Date(`${month}-27`).getTime()) / 86400000) : null;
              return (
                <tr key={vendor.id}>
                  <Td style={{ whiteSpace: 'nowrap' }}>
                    <div style={{ fontWeight: 700 }}>{vendor.name}</div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.55 }}>{vendor.code}</div>
                  </Td>
                  {OHSAP.map((f) => cell(vendor.id, f.key, v))}
                  <Td num style={{ fontWeight: 800, color: toneFor(ohsap, 95, 75) }}>{fmt(ohsap)}</Td>
                  {OTHER.map((f) => cell(vendor.id, f.key, v))}
                  <Td style={{ padding: '0.45rem 0.35rem' }}>
                    <input type="date" className={`cell-input${v.csms_submitted_on !== original[vendor.id]?.csms_submitted_on ? ' is-dirty' : ''}`} style={{ textAlign: 'left', minWidth: '8.5rem' }} value={v.csms_submitted_on} disabled={!editable} onChange={(e) => set(vendor.id, 'csms_submitted_on', e.target.value)} />
                    {late !== null && <div style={{ fontSize: '0.7rem', color: late > 0 ? '#dc2626' : '#059669', marginTop: '0.15rem' }}>{late > 0 ? `telat ${late} hari` : late === 0 ? 'tepat tgl 27' : `${-late} hari lebih awal`}</div>}
                  </Td>
                  <Td style={{ padding: '0.45rem 0.35rem' }}>
                    <select className={`cell-input${v.b3_waste_submitted !== original[vendor.id]?.b3_waste_submitted ? ' is-dirty' : ''}`} style={{ textAlign: 'left', minWidth: '6rem' }} value={v.b3_waste_submitted} disabled={!editable} onChange={(e) => set(vendor.id, 'b3_waste_submitted', e.target.value)}>
                      <option value="">—</option>
                      <option value="true">Diserahkan</option>
                      <option value="false">Tidak</option>
                    </select>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>
      {editable && <SaveBar dirty={dirtyIds.length} saving={saving} onSave={save} message={message && !dirtyIds.length ? message : null} />}
    </div>
  );
};

export default QhseInput;
