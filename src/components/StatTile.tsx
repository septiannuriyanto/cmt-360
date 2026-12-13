import React from 'react';
import Skeleton from './Skeleton';

// Subtle corner decoration per tile; drawn in currentColor so it follows the tile color in both themes
const TileDecoration: React.FC<{ variant: number }> = ({ variant }) => {
  const shapes = [
    <g key="rings" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="100" cy="20" r="22" />
      <circle cx="100" cy="20" r="40" />
      <circle cx="100" cy="20" r="58" />
    </g>,
    <g key="dots" fill="currentColor">
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={i} cx={52 + (i % 4) * 16} cy={12 + Math.floor(i / 4) * 16} r="2.5" />
      ))}
    </g>,
    <g key="stripes" stroke="currentColor" strokeWidth="2">
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1={40 + i * 14} y1="0" x2={100 + i * 14} y2="60" />
      ))}
    </g>,
    <g key="hexes" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M86 -6 l20 11.5 v23 l-20 11.5 l-20 -11.5 v-23 Z" />
      <path d="M62 28 l12 7 v14 l-12 7 l-12 -7 v-14 Z" />
    </g>,
  ];
  return (
    <svg
      viewBox="0 0 120 80"
      aria-hidden="true"
      style={{ position: 'absolute', top: 0, right: 0, width: '120px', height: '80px', opacity: 0.12, pointerEvents: 'none' }}
    >
      {shapes[variant % shapes.length]}
    </svg>
  );
};

interface StatTileProps {
  label: string;
  value: number | string | null;
  color: string;
  icon?: React.ReactNode;
  hint?: string;
  variant?: number;
  onClick?: () => void;
}

// Count tile in the Freon dashboard style: soft tinted gradient, corner ornament, big colored number
const StatTile: React.FC<StatTileProps> = ({ label, value, color, icon, hint, variant = 0, onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      style={{
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        padding: '1.25rem',
        borderRadius: '1rem',
        backgroundColor: 'var(--bg-color)',
        backgroundImage: `linear-gradient(135deg, var(--bg-color) 40%, color-mix(in srgb, ${color} 12%, var(--bg-color)) 100%)`,
        border: '2px solid transparent',
        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        cursor: onClick ? 'pointer' : 'default',
        color: 'inherit',
        font: 'inherit',
      }}
    >
      <div style={{ color }}>
        <TileDecoration variant={variant} />
      </div>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.03em', fontWeight: 600 }}>
        {icon && <span style={{ display: 'flex', color }}>{icon}</span>}
        <span style={{ color: 'var(--text-color)', opacity: 0.6 }}>{label}</span>
      </div>
      <div style={{ position: 'relative', fontSize: '2rem', fontWeight: 'bold', color, marginTop: '0.25rem', minHeight: '2.4rem', display: 'flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums' }}>
        {value === null ? <Skeleton width="3.5rem" height="1.9rem" radius="0.5rem" /> : typeof value === 'number' ? value.toLocaleString('id-ID') : value}
      </div>
      {hint && <div style={{ position: 'relative', fontSize: '0.78rem', color: 'var(--text-color)', opacity: 0.55, marginTop: '0.15rem' }}>{hint}</div>}
    </Tag>
  );
};

export default StatTile;
