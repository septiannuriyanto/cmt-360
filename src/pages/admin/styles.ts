// Shared styles & helpers for the Admin Management pages
import type React from 'react';

export const panelStyle: React.CSSProperties = { backgroundColor: 'var(--bg-color)', borderRadius: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' };
export const labelStyle: React.CSSProperties = { fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-color)', opacity: 0.8, marginBottom: '0.5rem', display: 'block' };
export const thStyle: React.CSSProperties = { position: 'sticky', top: 0, zIndex: 1, backgroundColor: 'var(--bg-color)', boxShadow: 'inset 0 -1px 0 var(--border-color)', whiteSpace: 'nowrap', textAlign: 'left', padding: '0.875rem 1rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.03em', color: 'var(--text-color)', fontWeight: 600 };
export const tdStyle: React.CSSProperties = { padding: '0.875rem 1rem', color: 'var(--text-color)', borderBottom: '1px solid var(--border-color)', fontSize: '0.9rem' };
export const secondaryButtonStyle: React.CSSProperties = { backgroundColor: 'transparent', backgroundImage: 'none', color: 'var(--text-color)', border: '1px solid var(--border-color)' };
export const linkButtonStyle: React.CSSProperties = { color: '#a855f7', fontWeight: 600, fontSize: '0.85rem', padding: 0 };

// Postgres error codes the admin pages can surface more helpfully
export const friendlyError = (error: { code?: string; message: string }) => {
  if (error.code === '23505') return 'That code already exists.';
  if (error.code === '23503') return 'This item is still in use, so it can\'t be deleted.';
  if (error.code === '23514') return 'Code must be uppercase.';
  return error.message;
};

// Standard password for new accounts and admin resets; users are nagged to change it
export const DEFAULT_PASSWORD = 'bersama';
// Matches admin_create_user / admin_reset_password in the database
export const MIN_ADMIN_PASSWORD_LENGTH = 6;

// Optional random alternative: 12 chars, always with a letter and a digit (matches the change-password rules)
export const generatePassword = () => {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(letters), pick(digits), ...Array.from({ length: 10 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
};
