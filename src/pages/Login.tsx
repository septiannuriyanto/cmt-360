import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, ClipboardCheck, Eye, EyeOff, Gauge, IdCard, KeyRound, Loader2, Mail, Moon, ShieldCheck, Sun, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Logo from '../components/Logo';
import '../styles/public.css';

const YEAR = new Date().getFullYear();

// What the identifier field currently holds, to adapt its icon and hint
const identifierKind = (value: string): 'empty' | 'email' | 'employee' => {
  const v = value.trim();
  if (!v) return 'empty';
  return v.includes('@') ? 'email' : 'employee';
};

const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, loading, accessError, signIn } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Send the user back to the page that bounced them here, if any
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/dashboard';

  if (!loading && session) return <Navigate to={from} replace />;

  const kind = identifierKind(identifier);
  const IdentifierIcon = kind === 'email' ? Mail : kind === 'employee' ? IdCard : UserRound;
  const canSubmit = !!identifier.trim() && !!password && !submitting;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    const message = await signIn(identifier.trim(), password);
    if (message) {
      setSubmitting(false);
      setError(message === 'Invalid login credentials'
        ? `Incorrect ${kind === 'employee' ? 'Employee ID' : 'email'} or password.`
        : message);
      return;
    }
    navigate(from, { replace: true });
  };

  const shownError = error ?? accessError;

  return (
    <div className="auth">
      <aside className="auth-brand">
        <Link to="/" className="pub-logo">
          <Logo />
          CMT 360
        </Link>

        <div>
          <h2>Setiap kontraktor, dilihat 360°.</h2>
          <p className="auth-brand-lead">
            Monitoring PA, fuel ratio, QHSE dan evaluasi kinerja vendor lokal dalam satu tempat.
          </p>
          <ul className="auth-points">
            <li><span><Gauge size={16} /></span> PA &amp; fuel ratio per unit, tiap bulan</li>
            <li><span><ClipboardCheck size={16} /></span> Evaluasi CSI &amp; CMT dengan skor otomatis</li>
            <li><span><ShieldCheck size={16} /></span> Akses sesuai role: Operation, QHSE, Evaluator</li>
          </ul>
        </div>

        <div className="auth-brand-foot">© {YEAR} CMT 360 · ScalarCoding for MDB Group</div>
      </aside>

      <main className="auth-main">
        <div className="auth-top">
          <Link to="/" className="auth-back"><ArrowLeft size={16} /> Home</Link>
          <button className="pub-icon-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>

        <div className="auth-form-wrap">
          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <Link to="/" className="pub-logo auth-mobile-logo">
              <Logo />
              CMT 360
            </Link>

            <div>
              <h1 className="auth-title">Sign in</h1>
              <p className="auth-subtitle">Use your email or Employee ID.</p>
            </div>

            <div>
              <label htmlFor="identifier" className="auth-label">Email or Employee ID</label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon"><IdentifierIcon size={18} /></span>
                <input
                  id="identifier"
                  className="auth-input"
                  type="text"
                  inputMode={kind === 'email' ? 'email' : 'text'}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  placeholder="name@email.com or 12345"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  aria-describedby="identifier-hint"
                />
              </div>
              <div id="identifier-hint" className="auth-hint" aria-live="polite">
                {kind !== 'empty' && (
                  <span key={kind} className="auth-hint-chip">
                    {kind === 'email' ? <Mail size={12} /> : <IdCard size={12} />}
                    {kind === 'email' ? 'Signing in with email' : 'Signing in with Employee ID'}
                  </span>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="password" className="auth-label">Password</label>
              <div className="auth-input-wrap">
                <span className="auth-input-icon"><KeyRound size={18} /></span>
                <input
                  id="password"
                  className="auth-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="auth-input-action"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {shownError && (
              <div role="alert" className="auth-error">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '0.05rem' }} />
                <span>{shownError}</span>
              </div>
            )}

            <button type="submit" className="pub-btn pub-btn-primary auth-submit" disabled={!canSubmit}>
              {submitting ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <>Sign in <ArrowRight size={17} /></>}
            </button>

            <p className="auth-note">
              Accounts are issued by your administrator. Forgot your password? Ask them to reset it.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
};

export default Login;
