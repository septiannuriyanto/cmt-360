import React from 'react';
import { Search, X } from 'lucide-react';
import { labelStyle } from './styles';

export { default as Modal } from '../../components/Modal';

// Shared components for the Admin Management pages (styles & helpers live in styles.ts)

export const PageHeader: React.FC<{ title: string; subtitle?: string; action?: React.ReactNode }> = ({ title, subtitle, action }) => (
  <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap' }}>
    <div>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>{title}</h1>
      {subtitle && <p style={{ color: 'var(--text-color)', opacity: 0.7 }}>{subtitle}</p>}
    </div>
    {action}
  </header>
);

export const Field: React.FC<{ label: string; htmlFor?: string; hint?: string; children: React.ReactNode }> = ({ label, htmlFor, hint, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <label htmlFor={htmlFor} style={labelStyle}>{label}</label>
    {children}
    {hint && <span style={{ fontSize: '0.75rem', color: 'var(--text-color)', opacity: 0.55, marginTop: '0.35rem' }}>{hint}</span>}
  </div>
);

export const Badge: React.FC<{ tone: 'green' | 'gray' | 'amber' | 'purple' | 'blue'; children: React.ReactNode }> = ({ tone, children }) => {
  const tones = {
    green: { color: '#059669', bg: 'rgba(16, 185, 129, 0.15)' },
    gray: { color: 'var(--text-color)', bg: 'var(--surface-color)' },
    amber: { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
    purple: { color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.15)' },
    blue: { color: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)' },
  };
  const t = tones[tone];
  return (
    <span style={{ color: t.color, backgroundColor: t.bg, padding: '0.2rem 0.6rem', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap', opacity: tone === 'gray' ? 0.75 : 1 }}>
      {children}
    </span>
  );
};

export const ActiveBadge: React.FC<{ active: boolean }> = ({ active }) => (
  <Badge tone={active ? 'green' : 'gray'}>{active ? 'Active' : 'Inactive'}</Badge>
);

export const ErrorBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="alert" style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', border: '1px solid #ef4444', backgroundColor: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', fontSize: '0.875rem' }}>
    {children}
  </div>
);

export const EmptyRow: React.FC<{ colSpan: number; children: React.ReactNode }> = ({ colSpan, children }) => (
  <tr>
    <td colSpan={colSpan} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-color)', opacity: 0.6 }}>{children}</td>
  </tr>
);

export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ checked, onChange, label, disabled }) => (
  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, fontSize: '0.9rem', color: 'var(--text-color)' }}>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{ width: '2.5rem', height: '1.4rem', borderRadius: '1rem', padding: '0.15rem', backgroundColor: checked ? 'var(--dark-green)' : 'var(--border-color)', transition: 'background-color 0.2s ease', display: 'flex', flexShrink: 0, cursor: 'inherit' }}
    >
      <span style={{ width: '1.1rem', height: '1.1rem', borderRadius: '50%', backgroundColor: '#fff', transform: checked ? 'translateX(1.1rem)' : 'translateX(0)', transition: 'transform 0.2s ease', boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
    </button>
    {label}
  </label>
);

export const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <div style={{ position: 'relative', width: '100%', maxWidth: '360px' }}>
    <Search size={18} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-color)', opacity: 0.5, pointerEvents: 'none' }} />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="input-field"
      style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem', borderRadius: '0.75rem' }}
    />
    {value && (
      <button onClick={() => onChange('')} aria-label="Clear search" style={{ position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)', display: 'flex', color: 'var(--text-color)', opacity: 0.5 }}>
        <X size={16} />
      </button>
    )}
  </div>
);

// Submit-style button with built-in disabled look
export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ disabled, style, children, ...rest }) => (
  <button
    className="btn-primary"
    disabled={disabled}
    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', whiteSpace: 'nowrap', opacity: disabled ? 0.4 : 1, cursor: disabled ? 'not-allowed' : 'pointer', ...style }}
    {...rest}
  >
    {children}
  </button>
);
