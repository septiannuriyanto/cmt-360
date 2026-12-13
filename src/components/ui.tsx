import React from 'react';
import { CheckCircle2, Loader2, Save } from 'lucide-react';
import { MONTHS } from '../lib/cmt';
import { thStyle, tdStyle } from '../pages/admin/styles';

export { PageHeader, Field, Badge, ErrorBox, EmptyRow, Toggle, SearchInput, Modal } from '../pages/admin/ui';

export const Panel: React.FC<{ title?: React.ReactNode; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; style?: React.CSSProperties; pad?: boolean }> = ({ title, subtitle, action, children, style, pad = true }) => (
  <section className="cmt-panel" style={{ padding: pad ? '1.25rem 1.5rem' : 0, ...style }}>
    {(title || action) && (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem', padding: pad ? 0 : '1.25rem 1.5rem 0' }}>
        <div>
          {title && <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{title}</h2>}
          {subtitle && <p style={{ fontSize: '0.82rem', opacity: 0.6, marginTop: '0.2rem' }}>{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

// Colored chip, tinted from its color
export const Pill: React.FC<{ color: string; children: React.ReactNode; title?: string }> = ({ color, children, title }) => (
  <span title={title} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.18rem 0.6rem', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700, whiteSpace: 'nowrap', color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}>
    {children}
  </span>
);

export const Spinner: React.FC<{ label?: string }> = ({ label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '2rem', justifyContent: 'center', opacity: 0.6 }}>
    <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} /> {label ?? 'Memuat…'}
  </div>
);

// Horizontally scrolling table with sticky header
// fill: grow to the rest of a FillPanel (page fills the viewport, table scrolls inside)
export const Table: React.FC<{ head: React.ReactNode[]; children: React.ReactNode; maxHeight?: string; align?: ('left' | 'right' | 'center')[]; fill?: boolean }> = ({ head, children, maxHeight = '70vh', align, fill }) => (
  <div style={{ overflow: 'auto', borderRadius: '0.75rem', ...(fill ? { flex: 1, minHeight: 0 } : { maxHeight }) }}>
    <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={i} style={{ ...thStyle, textAlign: align?.[i] ?? 'left' }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

export const Td: React.FC<React.TdHTMLAttributes<HTMLTableCellElement> & { num?: boolean }> = ({ num, style, ...rest }) => (
  <td {...rest} style={{ ...tdStyle, ...(num ? { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } : {}), ...style }} />
);

// Monthly bars (12 months) with an optional target line; values 0-100 by default
export const MonthBars: React.FC<{ values: (number | null)[]; target?: number; max?: number; color?: string; height?: number; suffix?: string }> = ({ values, target, max = 100, color = 'var(--brand-1)', height = 160, suffix = '%' }) => {
  const w = 600;
  const h = height;
  const pad = 22;
  const bw = (w - pad) / 12;
  const top = Math.max(max, ...values.map((v) => v ?? 0)) || 1;
  const y = (v: number) => h - pad - (v / top) * (h - pad * 2);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: 'block' }} role="img" aria-label="Grafik bulanan">
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ec4899" />
          <stop offset="1" stopColor="#7e22ce" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={pad} x2={w} y1={y(top * f)} y2={y(top * f)} stroke="var(--border-color)" strokeDasharray="3 5" />
      ))}
      {values.map((v, i) => {
        const x = pad + i * bw + bw * 0.18;
        return (
          <g key={i}>
            {v !== null && (
              <>
                <rect x={x} y={y(v)} width={bw * 0.64} height={Math.max(0, h - pad - y(v))} rx="5" fill={color === 'var(--brand-1)' ? 'url(#barGrad)' : color} opacity={0.92}>
                  <title>{`${MONTHS[i]}: ${v.toFixed(1)}${suffix}`}</title>
                </rect>
                <text x={x + bw * 0.32} y={y(v) - 5} textAnchor="middle" fontSize="11" fill="var(--text-color)" opacity="0.7">{Math.round(v)}</text>
              </>
            )}
            <text x={x + bw * 0.32} y={h - 6} textAnchor="middle" fontSize="11" fill="var(--text-color)" opacity="0.55">{MONTHS[i]}</text>
          </g>
        );
      })}
      {target !== undefined && (
        <g>
          <line x1={pad} x2={w} y1={y(target)} y2={y(target)} stroke="#ef4444" strokeWidth="1.5" strokeDasharray="6 4" />
          <text x={w - 4} y={y(target) - 4} textAnchor="end" fontSize="11" fill="#ef4444">Target {target}{suffix}</text>
        </g>
      )}
    </svg>
  );
};

// Circular gauge, used for the 360 score
export const Ring: React.FC<{ value: number | null; size?: number; label?: string; color?: string; textColor?: string; track?: string }> = ({ value, size = 120, label, color, textColor = 'var(--text-color)', track = 'var(--border-color)' }) => {
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value ?? 0));
  const id = `ring-${size}`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? 'Skor'} ${value ?? '-'}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ec4899" />
          <stop offset="0.5" stopColor="#a855f7" />
          <stop offset="1" stopColor="#8a1538" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth="9" />
      {v > 0 && (
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? `url(#${id})`} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dasharray 0.6s ease' }} />
      )}
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size / 4.2} fontWeight="800" fill={textColor}>
        {value === null ? '—' : Math.round(value)}
      </text>
      {label && <text x="50%" y={size / 2 + size / 5.2} textAnchor="middle" fontSize={size / 11} fill={textColor} opacity="0.6">{label}</text>}
    </svg>
  );
};

// Thin achievement bar for table cells
export const Meter: React.FC<{ value: number | null; color: string }> = ({ value, color }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>
    <span style={{ fontWeight: 700, color, fontVariantNumeric: 'tabular-nums', minWidth: '3.2rem', textAlign: 'right' }}>{value === null ? '—' : `${value.toFixed(1)}`}</span>
    <span style={{ width: '56px', height: '6px', borderRadius: '99px', background: 'var(--border-color)', overflow: 'hidden', flexShrink: 0 }}>
      <span style={{ display: 'block', height: '100%', width: `${Math.min(100, Math.max(0, value ?? 0))}%`, background: color, borderRadius: '99px' }} />
    </span>
  </div>
);

export const Toolbar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>{children}</div>
);

// Floating save button: flies in at the bottom-right while there are unsaved changes.
// After a save, the success message shows briefly in the same spot.
export const SaveBar: React.FC<{ dirty: number; saving: boolean; onSave: () => void; message?: string | null }> = ({ dirty, saving, onSave, message }) => {
  if (dirty > 0) {
    return (
      <button className="save-fab" onClick={onSave} disabled={saving} aria-label={`Simpan ${dirty} perubahan`}>
        {saving ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={18} />}
        Simpan
        <span className="save-fab-count">{dirty}</span>
      </button>
    );
  }
  return message ? (
    <div className="save-toast" role="status">
      <CheckCircle2 size={18} /> {message}
    </div>
  ) : null;
};
