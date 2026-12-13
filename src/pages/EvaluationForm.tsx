import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Select from '../components/Select';
import { Badge, ErrorBox, Field, Panel, Pill, Ring, Spinner } from '../components/ui';
import { secondaryButtonStyle } from './admin/styles';
import { CATEGORY_COLOR, PRIV, categoryFor, db, fmt, gradeFor, lastDayOf, monthKey, periodOf, useVendorOptions, type Criterion, type Evaluation } from '../lib/cmt';

const LEVEL_COLOR: Record<number, string> = { 1: '#dc2626', 2: '#f59e0b', 3: '#a855f7', 4: '#059669' };
const LEVEL_LABEL: Record<number, string> = { 1: 'Buruk', 2: 'Kurang', 3: 'Sedang', 4: 'Baik' };

type Scores = Record<string, { score: number | null; remark: string }>;

const RECOMMENDATION: Record<string, string> = {
  Baik: 'Diberikan apresiasi dan piagam penghargaan',
  Sedang: 'Pembinaan dan monitoring berkala',
  Kurang: 'Surat peringatan dan rencana perbaikan (corrective action plan)',
  Buruk: 'Evaluasi kontrak / dipertimbangkan tidak diperpanjang',
};

// Fill in, submit and approve a CSI or CMT evaluation. Scores 1-4 per criterion, N/A leaves it out.
const EvaluationForm: React.FC = () => {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { can, profile, position } = useAuth();
  const vendors = useVendorOptions();

  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [form, setForm] = useState<'CSI' | 'CMT'>(can(PRIV.INPUT_EVALUATION) && !can(PRIV.INPUT_OPERATION) ? 'CMT' : 'CSI');
  const [vendorId, setVendorId] = useState(params.get('vendor') ?? '');
  const [month, setMonth] = useState(monthKey(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)));
  const [periodStart, setPeriodStart] = useState(`${new Date().getFullYear()}-01-01`);
  const [periodEnd, setPeriodEnd] = useState(`${new Date().getFullYear()}-06-30`);
  const [evaluator, setEvaluator] = useState(profile?.fullName ?? '');
  const [evaluatorPos, setEvaluatorPos] = useState(position ?? '');
  const [notes, setNotes] = useState('');
  const [criteria, setCriteria] = useState<Criterion[] | null>(null);
  const [scores, setScores] = useState<Scores>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'' | 'draft' | 'submit' | 'approve'>('');

  // Existing evaluation
  useEffect(() => {
    if (isNew) return;
    Promise.all([
      db.from('evaluations').select('*, vendors(code, name)').eq('id', id).single(),
      db.from('evaluation_scores').select('criterion_id, score, remark').eq('evaluation_id', id),
    ]).then(([e, s]) => {
      if (e.error) return setError(e.error.message);
      const ev = e.data as Evaluation;
      setEvaluation(ev);
      setForm(ev.form_code);
      setVendorId(ev.vendor_id);
      setMonth(ev.period_start.slice(0, 7));
      setPeriodStart(ev.period_start);
      setPeriodEnd(ev.period_end);
      setEvaluator(ev.evaluator_name ?? '');
      setEvaluatorPos(ev.evaluator_position ?? '');
      setNotes(ev.notes ?? '');
      setScores(Object.fromEntries((s.data ?? []).map((r) => [r.criterion_id, { score: r.score, remark: r.remark ?? '' }])));
    });
  }, [id, isNew]);

  useEffect(() => {
    db.from('criteria').select('*').eq('form_code', form).eq('is_active', true).order('sort_order').then(({ data, error: e }) => {
      if (e) return setError(e.message);
      setCriteria((data as Criterion[]) ?? []);
    });
  }, [form]);

  const locked = evaluation?.status === 'APPROVED' || !(form === 'CSI' ? can(PRIV.INPUT_OPERATION) : can(PRIV.INPUT_EVALUATION));

  const result = useMemo(() => {
    let total = 0;
    let max = 0;
    let filled = 0;
    for (const c of criteria ?? []) {
      const s = scores[c.id]?.score;
      if (s) { total += s * c.weight; max += 4 * c.weight; filled++; }
    }
    const p = max ? (total / max) * 100 : null;
    return { total, max, filled, percent: p, category: categoryFor(p), grade: gradeFor(p) };
  }, [criteria, scores]);

  const groups = useMemo(() => {
    const g: { aspect: string; items: Criterion[] }[] = [];
    for (const c of criteria ?? []) {
      const last = g[g.length - 1];
      if (last?.aspect === c.aspect) last.items.push(c);
      else g.push({ aspect: c.aspect, items: [c] });
    }
    return g;
  }, [criteria]);

  const setScore = (cid: string, score: number | null) => !locked && setScores((p) => ({ ...p, [cid]: { score, remark: p[cid]?.remark ?? '' } }));

  const save = async (submit: boolean) => {
    if (!vendorId) return setError('Pilih vendor terlebih dahulu.');
    if (submit && result.filled === 0) return setError('Isi minimal satu parameter sebelum submit.');
    setBusy(submit ? 'submit' : 'draft');
    setError(null);
    const start = form === 'CSI' ? periodOf(month) : periodStart;
    const end = form === 'CSI' ? lastDayOf(month) : periodEnd;
    const { data, error: e } = await db.rpc('save_evaluation', {
      p_id: isNew ? null : id,
      p_form_code: form,
      p_vendor_id: vendorId,
      p_period_start: start,
      p_period_end: end,
      p_evaluator_name: evaluator || null,
      p_evaluator_position: evaluatorPos || null,
      p_notes: notes || null,
      p_submit: submit,
      p_scores: (criteria ?? []).filter((c) => scores[c.id]).map((c) => ({ criterion_id: c.id, score: scores[c.id].score, remark: scores[c.id].remark })),
    });
    setBusy('');
    if (e) return setError(e.message);
    navigate(`/dashboard/evaluations/${data}`, { replace: true });
    if (!isNew) {
      const { data: ev } = await db.from('evaluations').select('*, vendors(code, name)').eq('id', id).single();
      if (ev) setEvaluation(ev as Evaluation);
    }
  };

  const approve = async () => {
    setBusy('approve');
    const { error: e } = await db.rpc('approve_evaluation', { p_id: id });
    setBusy('');
    if (e) return setError(e.message);
    const { data: ev } = await db.from('evaluations').select('*, vendors(code, name)').eq('id', id).single();
    if (ev) setEvaluation(ev as Evaluation);
  };

  if (!isNew && !evaluation && !error) return <Spinner />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Link to="/dashboard/evaluations" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, opacity: 0.7, fontSize: '0.9rem' }}><ArrowLeft size={16} /> Semua evaluasi</Link>

      <header style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.35rem' }}>
            <Pill color={form === 'CMT' ? '#8a1538' : '#a855f7'}>{form === 'CMT' ? 'MFA-FM-CMT-001' : 'MFA-FM-DCC-032'}</Pill>
            {evaluation && <Badge tone={evaluation.status === 'APPROVED' ? 'green' : evaluation.status === 'SUBMITTED' ? 'purple' : 'gray'}>{evaluation.status}</Badge>}
          </div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            {form === 'CMT' ? 'Evaluasi Kinerja Kontraktor' : 'Survey Kepuasan Pelanggan (CSI)'}
          </h1>
        </div>
        {isNew && (
          <div className="seg">
            {(['CSI', 'CMT'] as const).map((f) => <button key={f} className={form === f ? 'active' : ''} onClick={() => { if (f !== form) { setForm(f); setScores({}); setCriteria(null); } }}>{f}</button>)}
          </div>
        )}
      </header>

      {error && <ErrorBox>{error}</ErrorBox>}
      {locked && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', borderRadius: '0.75rem', background: 'color-mix(in srgb, #a855f7 10%, var(--bg-color))', fontSize: '0.9rem' }}>
          <Lock size={16} /> {evaluation?.status === 'APPROVED' ? 'Evaluasi ini sudah di-approve dan terkunci.' : `Anda hanya bisa melihat: input ${form} butuh privilege ${form === 'CSI' ? 'INPUT_OPERATION' : 'INPUT_EVALUATION'}.`}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: '1.25rem', alignItems: 'start' }} className="eval-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Panel title="Identitas">
            <div className="form-grid">
              <div style={{ gridColumn: '1 / -1' }}>
                <Field label="Nama vendor / kontraktor">
                  {locked ? <input className="input-field" disabled value={evaluation?.vendors?.name ?? ''} /> :
                    <Select value={vendorId} onChange={setVendorId} placeholder="Pilih vendor" options={vendors.map((v) => ({ value: v.id, label: `${v.code} · ${v.name}` }))} />}
                </Field>
              </div>
              {form === 'CSI' ? (
                <Field label="Periode (bulan)"><input type="month" className="input-field" disabled={locked} value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
              ) : (
                <>
                  <Field label="Periode dari"><input type="date" className="input-field" disabled={locked} value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} /></Field>
                  <Field label="Periode sampai"><input type="date" className="input-field" disabled={locked} value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} /></Field>
                </>
              )}
              <Field label={form === 'CSI' ? 'Nama pengisi survey' : 'Evaluator'}><input className="input-field" disabled={locked} value={evaluator} onChange={(e) => setEvaluator(e.target.value)} /></Field>
              <Field label="Jabatan"><input className="input-field" disabled={locked} value={evaluatorPos} onChange={(e) => setEvaluatorPos(e.target.value)} /></Field>
            </div>
          </Panel>

          {!criteria ? <Spinner /> : groups.map((g) => (
            <Panel key={g.aspect} title={g.aspect}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {g.items.map((c) => {
                  const current = scores[c.id]?.score ?? null;
                  const answered = c.id in scores;
                  return (
                    <div key={c.id}>
                      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'baseline', marginBottom: '0.6rem' }}>
                        <span style={{ fontWeight: 800, color: '#be185d', minWidth: '2.4rem' }}>{c.code}</span>
                        <span style={{ fontWeight: 600, flex: 1 }}>{c.title}</span>
                        <button type="button" disabled={locked} onClick={() => setScore(c.id, null)} style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '99px', border: '1px solid var(--border-color)', color: 'var(--text-color)', opacity: answered && current === null ? 1 : 0.5, background: answered && current === null ? 'var(--surface-color)' : 'transparent' }}>N/A</button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.5rem' }}>
                        {[1, 2, 3, 4].map((n) => (
                          <button key={n} type="button" disabled={locked} className={`level-option${current === n ? ' selected' : ''}`} onClick={() => setScore(c.id, n)} style={current === n ? { borderColor: LEVEL_COLOR[n], background: `color-mix(in srgb, ${LEVEL_COLOR[n]} 10%, var(--bg-color))` } : undefined}>
                            <span className="level-num" style={{ background: LEVEL_COLOR[n], opacity: current === null || current === n ? 1 : 0.45 }}>{n}</span>
                            <span><strong style={{ display: 'block', fontSize: '0.75rem', color: LEVEL_COLOR[n] }}>{LEVEL_LABEL[n]}</strong>{c.levels[String(n)]}</span>
                          </button>
                        ))}
                      </div>
                      {answered && (
                        <input className="input-field" disabled={locked} placeholder="Keterangan (opsional)" value={scores[c.id]?.remark ?? ''} style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                          onChange={(e) => setScores((p) => ({ ...p, [c.id]: { score: p[c.id]?.score ?? null, remark: e.target.value } }))} />
                      )}
                    </div>
                  );
                })}
              </div>
            </Panel>
          ))}

          <Panel title="Catatan">
            <textarea className="input-field" rows={3} disabled={locked} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan evaluator" />
          </Panel>
        </div>

        <aside style={{ position: 'sticky', top: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <section className="cmt-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', background: 'linear-gradient(160deg, #2a0a1f, #4c1d95 70%, #8a1538)', color: '#fff', border: 'none' }}>
            <Ring value={result.percent} size={140} label="PERSEN" color="#f9a8d4" textColor="#fff" track="rgba(255,255,255,0.15)" />
            {result.category ? <Pill color={CATEGORY_COLOR[result.category]}>{result.category}{form === 'CSI' ? ` · Predikat ${result.grade}` : ''}</Pill> : <span style={{ opacity: 0.7, fontSize: '0.85rem' }}>Belum ada nilai</span>}
            <div style={{ fontSize: '0.82rem', opacity: 0.85, textAlign: 'center' }}>
              Skor {fmt(result.total)} / {fmt(result.max)} · {result.filled} dari {criteria?.length ?? 0} parameter dinilai
            </div>
            {result.category && <div style={{ fontSize: '0.82rem', textAlign: 'center', padding: '0.6rem 0.75rem', borderRadius: '0.7rem', background: 'rgba(255,255,255,0.08)' }}><strong>Rekomendasi:</strong> {RECOMMENDATION[result.category]}</div>}
          </section>
          <div className="cmt-panel" style={{ padding: '1rem', fontSize: '0.78rem', lineHeight: 1.6, opacity: 0.85 }}>
            <strong>Kategori</strong><br />
            &lt; 41% Buruk · 41–59% Kurang · 60–79% Sedang · ≥ 80% Baik
            {form === 'CSI' && <><br /><strong>Predikat CSI</strong><br />A ≥ 85 · B ≥ 75 · C ≥ 60 · D &lt; 60</>}
          </div>
          {!locked && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button className="btn-primary" disabled={!!busy} onClick={() => save(true)} style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem', alignItems: 'center' }}>
                {busy === 'submit' && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />} Submit evaluasi
              </button>
              <button className="btn-primary" style={secondaryButtonStyle} disabled={!!busy} onClick={() => save(false)}>{busy === 'draft' ? 'Menyimpan…' : 'Simpan draft'}</button>
            </div>
          )}
          {evaluation?.status === 'SUBMITTED' && can(PRIV.APPROVE_EVALUATION) && (
            <button className="btn-primary" disabled={!!busy} onClick={approve} style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem', alignItems: 'center', backgroundImage: 'linear-gradient(120deg, #047857, #10b981)' }}>
              {busy === 'approve' ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle2 size={16} />} Approve
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};

export default EvaluationForm;
