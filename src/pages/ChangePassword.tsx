import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Eye, EyeOff, Loader2, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MIN_LENGTH = 8;

const panelStyle: React.CSSProperties = { backgroundColor: 'var(--bg-color)', borderRadius: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', maxWidth: '480px' };
const labelStyle: React.CSSProperties = { fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-color)', opacity: 0.8, marginBottom: '0.5rem', display: 'block' };

const PasswordInput: React.FC<{
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
}> = ({ id, label, value, onChange, autoComplete, autoFocus }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          id={id}
          className="input-field"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          required
          style={{ paddingRight: '2.75rem' }}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', display: 'flex', color: 'var(--text-color)', opacity: 0.5 }}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
};

const Rule: React.FC<{ ok: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: ok ? 'var(--primary-color)' : 'var(--text-color)', opacity: ok ? 1 : 0.6 }}>
    {ok ? <Check size={14} strokeWidth={3} /> : <X size={14} />}
    {children}
  </li>
);

const ChangePassword: React.FC = () => {
  const navigate = useNavigate();
  const { changePassword, profile } = useAuth();
  // Captured on mount: the flag flips once the change succeeds, but the page should keep its forced wording
  const [forced] = useState(() => !!profile?.isDefaultPassword);
  const exitPath = forced ? '/dashboard' : '/dashboard/settings';
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const longEnough = next.length >= MIN_LENGTH;
  const hasLetterAndNumber = /[A-Za-z]/.test(next) && /\d/.test(next);
  const differs = next.length > 0 && next !== current;
  const matches = confirm.length > 0 && next === confirm;
  const canSubmit = !!current && longEnough && hasLetterAndNumber && differs && matches && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    const message = await changePassword(current, next);
    setSubmitting(false);
    if (message) {
      setError(message);
      return;
    }
    setDone(true);
  };

  const backButton = (
    <button
      type="button"
      onClick={() => navigate('/dashboard/settings')}
      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', color: 'var(--text-color)', opacity: 0.7, fontWeight: 600, fontSize: '0.9rem', padding: 0, alignSelf: 'flex-start' }}
    >
      <ArrowLeft size={16} />
      Back to Settings
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {!forced && backButton}
      <header>
        <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Change Password</h1>
        <p style={{ color: 'var(--text-color)', opacity: 0.7 }}>Use a password you don't use anywhere else.</p>
      </header>

      {forced && !done && (
        <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.875rem 1rem', borderRadius: '0.75rem', border: '1px solid #f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.1)', color: 'var(--text-color)', maxWidth: '480px' }}>
          <ShieldAlert size={20} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '0.05rem' }} />
          <p style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
            You're using a default password. Change it to continue using the app.
          </p>
        </div>
      )}

      {done ? (
        <div role="status" style={{ ...panelStyle, alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <CheckCircle2 size={22} style={{ color: 'var(--primary-color)', flexShrink: 0, marginTop: '0.1rem' }} />
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-color)' }}>Your password has been changed</div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-color)', opacity: 0.7, marginTop: '0.25rem' }}>Use your new password the next time you sign in.</div>
            </div>
          </div>
          <button className="btn-primary" onClick={() => navigate(exitPath, { replace: true })}>{forced ? 'Continue' : 'Done'}</button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={panelStyle}>
          <PasswordInput id="current-password" label="Current Password" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
          <PasswordInput id="new-password" label="New Password" value={next} onChange={setNext} autoComplete="new-password" />
          <PasswordInput id="confirm-password" label="Confirm New Password" value={confirm} onChange={setConfirm} autoComplete="new-password" />

          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.375rem' }} aria-label="Password requirements">
            <Rule ok={longEnough}>At least {MIN_LENGTH} characters</Rule>
            <Rule ok={hasLetterAndNumber}>Contains letters and numbers</Rule>
            <Rule ok={differs}>Different from your current password</Rule>
            <Rule ok={matches}>Both new passwords match</Rule>
          </ul>

          {error && (
            <div role="alert" style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', border: '1px solid #ef4444', backgroundColor: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', fontSize: '0.875rem' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            {!forced && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate('/dashboard/settings')}
                style={{ backgroundColor: 'transparent', color: 'var(--text-color)', border: '1px solid var(--border-color)' }}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="btn-primary"
              disabled={!canSubmit}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: canSubmit ? 1 : 0.4, cursor: canSubmit ? 'pointer' : 'not-allowed' }}
            >
              {submitting && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
              {submitting ? 'Saving...' : 'Change Password'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ChangePassword;
