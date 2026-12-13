import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { EmptyRow, ErrorBox, PageHeader, Panel, SaveBar, SearchInput, Spinner, Table, Td } from '../components/ui';
import { fillPage, fillPanel } from '../components/layout';
import { PRIV, db, fmt, fuelTone, monthKey, periodLabel, periodOf, toNum, toneFor } from '../lib/cmt';

interface UnitRow {
  id: string;
  unit_code: string;
  equipment_type: string;
  fuel_ratio_target: number | null;
  vendors: { code: string; name: string } | null;
}

const FIELDS = [
  { key: 'pa_pct', label: 'PA %', hint: '0-100' },
  { key: 'hm', label: 'HM' },
  { key: 'fuel_liters', label: 'Fuel (L)' },
  { key: 'unscheduled_breakdowns', label: 'BD unsch.' },
  { key: 'p2h_days', label: 'P2H (hari)' },
  { key: 'timesheet_recon_days', label: 'Recon TS (hari)' },
] as const;
type FieldKey = typeof FIELDS[number]['key'];
type Values = Record<FieldKey, string>;

const blank = (): Values => ({ pa_pct: '', hm: '', fuel_liters: '', unscheduled_breakdowns: '', p2h_days: '', timesheet_recon_days: '' });

// Monthly grid for Operation: PA, HM, fuel and the CSI inputs per unit
const OperationInput: React.FC = () => {
  const { can } = useAuth();
  const editable = can(PRIV.INPUT_OPERATION);
  const [month, setMonth] = useState(monthKey(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)));
  const [units, setUnits] = useState<UnitRow[] | null>(null);
  const [values, setValues] = useState<Record<string, Values>>({});
  const [original, setOriginal] = useState<Record<string, Values>>({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      db.from('units').select('id, unit_code, equipment_type, fuel_ratio_target, vendors(code, name)').eq('is_active', true).order('unit_code'),
      db.from('unit_monthly').select('*').eq('period', periodOf(month)),
    ]).then(([u, m]) => {
      if (cancelled) return;
      if (u.error || m.error) return setError((u.error ?? m.error)!.message);
      const vals: Record<string, Values> = {};
      for (const unit of (u.data ?? []) as unknown as UnitRow[]) vals[unit.id] = blank();
      for (const row of m.data ?? []) {
        vals[row.unit_id] = Object.fromEntries(FIELDS.map((f) => [f.key, row[f.key] === null || row[f.key] === undefined ? '' : String(row[f.key])])) as Values;
      }
      const sorted = ((u.data ?? []) as unknown as UnitRow[]).sort((a, b) => (a.vendors?.name ?? '').localeCompare(b.vendors?.name ?? '') || a.unit_code.localeCompare(b.unit_code));
      setUnits(sorted);
      setValues(vals);
      setOriginal(structuredClone(vals));
    });
    return () => { cancelled = true; };
  }, [month]);

  const dirtyIds = useMemo(() => Object.keys(values).filter((id) => JSON.stringify(values[id]) !== JSON.stringify(original[id])), [values, original]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (units ?? []).filter((u) => !q || u.unit_code.toLowerCase().includes(q) || (u.vendors?.name ?? '').toLowerCase().includes(q));
  }, [units, search]);

  const set = (id: string, key: FieldKey, v: string) => setValues((p) => ({ ...p, [id]: { ...p[id], [key]: v } }));

  const save = async () => {
    const payload: Record<string, string | number | null>[] = dirtyIds.map((id) => ({
      unit_id: id,
      period: periodOf(month),
      ...Object.fromEntries(FIELDS.map((f) => [f.key, toNum(values[id][f.key])])),
      unscheduled_breakdowns: toNum(values[id].unscheduled_breakdowns) ?? 0,
    }));
    const bad = payload.find((p) => p.pa_pct !== null && (Number(p.pa_pct) < 0 || Number(p.pa_pct) > 100));
    if (bad) return setError('PA harus di antara 0 dan 100.');
    setSaving(true);
    setError(null);
    const { error: e } = await db.from('unit_monthly').upsert(payload, { onConflict: 'unit_id,period' });
    setSaving(false);
    if (e) return setError(e.message);
    setOriginal(structuredClone(values));
    setMessage(`${payload.length} unit tersimpan untuk ${periodLabel(periodOf(month))}.`);
  };

  // Rows that start a new vendor group get a header row
  const groupStarts = useMemo(() => new Set(rows.filter((u, i) => i === 0 || (rows[i - 1].vendors?.name ?? '') !== (u.vendors?.name ?? '')).map((u) => u.id)), [rows]);

  return (
    <div style={fillPage}>
      <PageHeader
        title="PA & Fuel Ratio"
        subtitle="Input bulanan Operation: physical availability, hour meter, konsumsi BBM, breakdown, P2H dan rekonsiliasi time sheet."
        action={<input type="month" className="input-field" style={{ width: '12rem' }} value={month} onChange={(e) => { if (e.target.value) { setMonth(e.target.value); setUnits(null); setMessage(null); } }} />}
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      {!editable && <ErrorBox>Anda hanya bisa melihat. Input butuh privilege INPUT_OPERATION.</ErrorBox>}
      <Panel pad={false} style={fillPanel}>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem 1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Cari unit atau vendor…" />
          <span style={{ marginLeft: 'auto', fontSize: '0.85rem', opacity: 0.6 }}>{periodLabel(periodOf(month))} · {rows.length} unit</span>
        </div>
        {!units ? <Spinner /> : (
          <Table fill head={['Unit', ...FIELDS.map((f) => f.label), 'Fuel ratio', 'Target', 'Deviasi']} align={['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right']}>
            {rows.length === 0 && <EmptyRow colSpan={10}>Tidak ada unit aktif.</EmptyRow>}
            {rows.map((u) => {
              const v = values[u.id] ?? blank();
              const hm = toNum(v.hm);
              const fuel = toNum(v.fuel_liters);
              const ratio = hm && fuel !== null ? fuel / hm : null;
              const dev = ratio !== null && u.fuel_ratio_target ? ((ratio - u.fuel_ratio_target) / u.fuel_ratio_target) * 100 : null;
              const dirty = dirtyIds.includes(u.id);
              const vendorName = u.vendors?.name ?? '—';
              const showGroup = groupStarts.has(u.id);
              return (
                <React.Fragment key={u.id}>
                  {showGroup && (
                    <tr><td colSpan={10} style={{ padding: '0.55rem 1rem', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#be185d', background: 'color-mix(in srgb, #ec4899 6%, var(--bg-color))', borderBottom: '1px solid var(--border-color)' }}>{vendorName}</td></tr>
                  )}
                  <tr>
                    <Td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700 }}>{u.unit_code}</div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.55 }}>{u.equipment_type}</div>
                    </Td>
                    {FIELDS.map((f) => (
                      <Td key={f.key} style={{ padding: '0.45rem 0.4rem' }}>
                        <input
                          className={`cell-input${dirty && v[f.key] !== original[u.id]?.[f.key] ? ' is-dirty' : ''}`}
                          inputMode="decimal"
                          value={v[f.key]}
                          disabled={!editable}
                          onChange={(e) => set(u.id, f.key, e.target.value)}
                          style={f.key === 'pa_pct' ? { color: toneFor(toNum(v.pa_pct)), fontWeight: 700 } : undefined}
                          aria-label={`${f.label} ${u.unit_code}`}
                        />
                      </Td>
                    ))}
                    <Td num style={{ fontWeight: 700 }}>{fmt(ratio, 2)}</Td>
                    <Td num style={{ opacity: 0.6 }}>{fmt(u.fuel_ratio_target)}</Td>
                    <Td num style={{ color: fuelTone(dev), fontWeight: 700 }}>{dev === null ? '—' : `${dev > 0 ? '+' : ''}${fmt(dev)}%`}</Td>
                  </tr>
                </React.Fragment>
              );
            })}
          </Table>
        )}
      </Panel>
      {editable && <SaveBar dirty={dirtyIds.length} saving={saving} onSave={save} message={message && !dirtyIds.length ? message : null} />}
    </div>
  );
};

export default OperationInput;
