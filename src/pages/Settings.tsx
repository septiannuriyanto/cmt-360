import React from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const panelStyle: React.CSSProperties = { backgroundColor: 'var(--bg-color)', borderRadius: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' };
const labelStyle: React.CSSProperties = { fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.03em', fontWeight: 600, color: 'var(--text-color)', opacity: 0.55 };
const valueStyle: React.CSSProperties = { fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-color)', marginTop: '0.25rem', overflowWrap: 'anywhere' };

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

const InfoItem: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <div style={labelStyle}>{label}</div>
    <div style={valueStyle}>{children}</div>
  </div>
);

const Empty = () => <span style={{ opacity: 0.4 }}>—</span>;

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, position, roles, isSuperUser } = useAuth();
  const displayName = profile?.fullName || user?.email || 'User';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Settings</h1>
        <p style={{ color: 'var(--text-color)', opacity: 0.7 }}>Manage your account.</p>
      </header>

      <section style={panelStyle} aria-labelledby="account-info-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: 0 }}>
            <div
              aria-hidden="true"
              style={{ width: '3.25rem', height: '3.25rem', borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--dark-green)', color: '#fff', fontWeight: 700, fontSize: '1.1rem' }}
            >
              {initials(displayName)}
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 id="account-info-title" style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.03em', fontWeight: 600, color: 'var(--text-color)', opacity: 0.55 }}>
                Account Info
              </h2>
              <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--text-color)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                {displayName}
                {isSuperUser && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.7rem', fontWeight: 600, padding: '0.15rem 0.5rem', borderRadius: '1rem', color: '#8b5cf6', backgroundColor: 'rgba(139, 92, 246, 0.15)' }}>
                    <ShieldCheck size={12} /> Super User
                  </span>
                )}
              </div>
            </div>
          </div>
          <button className="btn-primary" onClick={() => navigate('change-password')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}>
            <KeyRound size={16} />
            Change Password
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)' }}>
          <InfoItem label="Full Name">{profile?.fullName || <Empty />}</InfoItem>
          <InfoItem label="Email">{user?.email || <Empty />}</InfoItem>
          <InfoItem label="Employee ID">{profile?.employeeId || <Empty />}</InfoItem>
          <InfoItem label="Company">
            {profile?.company ? `${profile.company.name} (${profile.company.code})` : <Empty />}
          </InfoItem>
          <InfoItem label="Position">{position || <Empty />}</InfoItem>
          <InfoItem label="Roles">
            {roles.length ? (
              <span style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                {roles.map((r) => (
                  <span key={r} style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '1rem', color: 'var(--text-color)', border: '1px solid var(--border-color)' }}>
                    {r}
                  </span>
                ))}
              </span>
            ) : <Empty />}
          </InfoItem>
        </div>
      </section>
    </div>
  );
};

export default Settings;
