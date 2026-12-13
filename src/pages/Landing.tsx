import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  ClipboardCheck,
  FileSpreadsheet,
  Fuel,
  Gauge,
  HardHat,
  History,
  Moon,
  Radar,
  ShieldCheck,
  Sun,
  Truck,
  Users,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import Logo from '../components/Logo';
import '../styles/public.css';

const YEAR = new Date().getFullYear();

// What "CMT" stands for, with the letters of the acronym picked out
const Acronym: React.FC = () => (
  <span>
    {[['C', 'ontractor '], ['M', 'anagement '], ['T', 'ool · 360° Vendor View']].map(([key, rest], i) => (
      <React.Fragment key={i}>
        <strong style={{ color: 'var(--brand-2)', fontWeight: 800 }}>{key}</strong>
        {rest}
      </React.Fragment>
    ))}
  </span>
);

const FEATURES = [
  {
    icon: Gauge,
    title: 'Physical availability',
    text: 'PA bulanan setiap unit alat berat terhadap target kontrak 85%, lengkap dengan HM dan breakdown unschedule.',
  },
  {
    icon: Fuel,
    title: 'Fuel ratio',
    text: 'Konsumsi BBM per HM dibanding fuel index kontrak. Deviasi di atas toleransi langsung terlihat merah.',
  },
  {
    icon: HardHat,
    title: 'QHSE compliance',
    text: 'OHSAP (inspeksi, OHS talk, hazob, sport, wellness, JAGA), KPLH, CSMS, SPIP dan masa berlaku commissioning.',
  },
  {
    icon: ClipboardCheck,
    title: 'Evaluasi CSI & CMT',
    text: 'Form MFA-FM-CMT-001 dan survey CSI digital: nilai 1-4 per parameter, persentase dan kategori otomatis.',
  },
];

const FLOW: { title: string; text: string; color: string }[] = [
  { title: 'Register', text: 'Vendor, legalitas (NIB RBA, KBLI), kontrak, unit dan PJO tercatat di satu tempat.', color: '#8a1538' },
  { title: 'Monitor', text: 'Operation input PA, HM & fuel; QHSE input OHSAP, KPLH, CSMS dan commissioning tiap bulan.', color: '#be185d' },
  { title: 'Evaluate', text: 'Operation mengisi CSI, evaluator mengisi evaluasi kinerja kontraktor per periode.', color: '#a855f7' },
  { title: 'Decide', text: 'Skor 360 per vendor jadi dasar apresiasi, pembinaan, atau keputusan perpanjangan kontrak.', color: '#7e22ce' },
];

const ASPECTS: { label: string; text: string }[] = [
  { label: 'Legal', text: 'NIB RBA, KBLI 77395 & 78101, CSMS' },
  { label: 'Teknis', text: 'Umur alat ≤ 5 tahun, perawatan SPIP' },
  { label: 'Operasi', text: 'Fuel ratio, PJO ber-POP' },
  { label: 'Kinerja', text: 'Workshop, PA ≥ 85%, CSI "Baik"' },
  { label: 'Keuangan', text: 'Term of payment, kepatuhan PPN' },
  { label: 'KPLH', text: 'KPLH, OHSAP, CSMS, limbah B3' },
];

// Illustration: one vendor's 360 scorecard
const HeroCard: React.FC = () => {
  const metrics = [
    { label: 'PA', value: 93.4, color: '#10b981' },
    { label: 'CSI', value: 87.3, color: '#a855f7' },
    { label: 'OHSAP', value: 91.7, color: '#ec4899' },
    { label: 'KPLH', value: 100, color: '#be185d' },
  ];
  return (
    <div className="pub-visual" aria-hidden="true">
      <div className="pub-card">
        <div className="pub-card-head">
          <div className="pub-card-icon"><Truck size={24} /></div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.01em' }}>CV Contoh Mandiri</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>2 unit · Dump Truck, Compactor</div>
          </div>
          <span style={{ padding: '0.25rem 0.65rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, color: '#059669', background: 'rgba(16, 185, 129, 0.14)' }}>
            Baik · A
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginTop: '1.1rem' }}>
          <div style={{ position: 'relative', width: 108, height: 108, flexShrink: 0 }}>
            <svg width="108" height="108" viewBox="0 0 108 108">
              <defs>
                <linearGradient id="heroRing" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#ec4899" />
                  <stop offset="0.5" stopColor="#a855f7" />
                  <stop offset="1" stopColor="#8a1538" />
                </linearGradient>
              </defs>
              <circle cx="54" cy="54" r="45" fill="none" stroke="var(--line)" strokeWidth="9" />
              <circle cx="54" cy="54" r="45" fill="none" stroke="url(#heroRing)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${0.92 * 283} 283`} transform="rotate(-90 54 54)" />
              <text x="54" y="52" textAnchor="middle" dominantBaseline="central" fontSize="26" fontWeight="800" fill="currentColor">92</text>
              <text x="54" y="76" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.55">SKOR 360</text>
            </svg>
          </div>
          <ul style={{ listStyle: 'none', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.55rem', margin: 0, padding: 0 }}>
            {metrics.map((m) => (
              <li key={m.label} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.82rem' }}>
                <span style={{ width: '3.2rem', fontWeight: 700 }}>{m.label}</span>
                <span style={{ flex: 1, height: 7, borderRadius: 99, background: 'var(--line)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${m.value}%`, background: m.color, borderRadius: 99 }} />
                </span>
                <span style={{ width: '2.6rem', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--muted)' }}>{m.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="pub-float pub-float-top">
        <span style={{ display: 'flex', color: '#10b981' }}><BadgeCheck size={18} /></span>
        <div>
          <div style={{ fontWeight: 700 }}>Fuel ratio 5,6 L/HM</div>
          <div style={{ color: 'var(--muted)' }}>Target 6 · hemat 6,7%</div>
        </div>
      </div>
      <div className="pub-float pub-float-bottom">
        <span style={{ display: 'flex', color: '#ec4899' }}><BellRing size={18} /></span>
        <div>
          <div style={{ fontWeight: 700 }}>Commissioning PS-DT01</div>
          <div style={{ color: 'var(--muted)' }}>Expired dalam 14 hari</div>
        </div>
      </div>
    </div>
  );
};

const Landing: React.FC = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="pub">
      <header className="pub-nav">
        <div className="pub-container pub-nav-inner">
          <Link to="/" className="pub-logo">
            <Logo />
            CMT 360
          </Link>
          <nav className="pub-nav-links" aria-label="Sections">
            <a href="#features">Fitur</a>
            <a href="#workflow">Alur</a>
            <a href="#evaluation">Evaluasi</a>
          </nav>
          <div className="pub-nav-actions">
            <button className="pub-icon-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <Link to="/login" className="pub-btn pub-btn-primary" style={{ padding: '0.6rem 1.1rem' }}>
              <span className="pub-nav-signin-label">Masuk</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <div className="pub-hero-wrap">
          <div className="pub-hero-bg" aria-hidden="true">
            <div className="pub-blob pub-blob-1" />
            <div className="pub-blob pub-blob-2" />
            <div className="pub-blob pub-blob-3" />
            <div className="pub-hero-beam" />
            <div className="pub-hero-grid" />
            <div className="pub-hero-fade" />
          </div>
          <section className="pub-container pub-hero">
            <div>
              <div className="pub-eyebrow" style={{ marginBottom: '1.25rem' }}>
                <span className="pub-eyebrow-dot"><Radar size={13} /></span>
                <Acronym />
              </div>
              <h1 className="pub-title">
                Setiap kontraktor, <br /><span className="pub-title-accent">dilihat 360°</span>.
              </h1>
              <p className="pub-lead">
                CMT 360 menyatukan monitoring vendor lokal MIFA: performa unit, fuel ratio, kepatuhan QHSE,
                legalitas kontrak, dan evaluasi kinerja dalam satu dashboard, menggantikan belasan sheet Excel.
              </p>
              <div className="pub-cta">
                <Link to="/login" className="pub-btn pub-btn-primary">
                  Masuk ke CMT 360 <ArrowRight size={17} />
                </Link>
                <a href="#workflow" className="pub-btn pub-btn-ghost">Lihat alurnya</a>
              </div>
              <div className="pub-proof">
                <span><ShieldCheck size={17} /> Akses per role</span>
                <span><FileSpreadsheet size={17} /> Import dari Excel</span>
                <span><History size={17} /> Jejak audit</span>
              </div>
            </div>
            <HeroCard />
          </section>
        </div>

        <section id="features" className="pub-section" style={{ scrollMarginTop: '4.5rem' }}>
          <div className="pub-container">
            <div className="pub-section-head">
              <div className="pub-kicker">Fitur</div>
              <h2 className="pub-h2">Dari unit di lapangan sampai rapor vendor.</h2>
            </div>
            <div className="pub-features">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <article key={title} className="pub-feature">
                  <div className="pub-feature-icon"><Icon size={22} /></div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="workflow" className="pub-section" style={{ scrollMarginTop: '4.5rem', paddingTop: 0 }}>
          <div className="pub-container">
            <div className="pub-section-head">
              <div className="pub-kicker">Alur</div>
              <h2 className="pub-h2">Empat langkah, tiap langkah ada pemiliknya.</h2>
            </div>
            <ol className="pub-flow" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {FLOW.map((step, i) => (
                <li key={step.title} className="pub-flow-step">
                  <span className="pub-flow-num" style={{ background: step.color }}>{i + 1}</span>
                  <h4>{step.title}</h4>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="evaluation" className="pub-section" style={{ scrollMarginTop: '4.5rem', paddingTop: 0 }}>
          <div className="pub-container pub-expiry">
            <div>
              <div className="pub-kicker">Evaluasi</div>
              <h2 className="pub-h2">Enam aspek, satu skor yang jelas.</h2>
              <p className="pub-expiry-lead">
                Tiap parameter dinilai 1 (Buruk) sampai 4 (Baik). Persentase dihitung otomatis lalu dikategorikan
                <span className="pub-stage-chip is-inside">Baik ≥ 80%</span> hingga
                <span className="pub-stage-chip is-outside">Buruk &lt; 41%</span>, lengkap dengan rekomendasinya.
              </p>
              <ul className="pub-expiry-points">
                <li><Users size={18} /> Operation, QHSE dan evaluator mengisi bagiannya masing-masing</li>
                <li><BellRing size={18} /> Peringatan kontrak dan commissioning yang akan habis</li>
                <li><History size={18} /> Evaluasi yang sudah di-approve terkunci, siapa dan kapan tercatat</li>
              </ul>
            </div>
            <ol className="pub-expiry-timeline" aria-label="Aspek evaluasi">
              {ASPECTS.map((s) => (
                <li key={s.label}>
                  <span className="pub-expiry-day">{s.label}</span>
                  <span className="pub-expiry-text">{s.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="pub-container" style={{ paddingBottom: '4rem' }}>
          <div className="pub-band">
            <div>
              <h2>Siap evaluasi periode ini?</h2>
              <p>Masuk dengan email atau Employee ID akun MIFA Anda.</p>
            </div>
            <Link to="/login" className="pub-btn pub-btn-primary">
              Masuk <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="pub-footer">
        <div className="pub-container pub-footer-inner">
          <span className="pub-logo" style={{ fontSize: '1rem' }}>
            <Logo size={15} box="1.75rem" />
            CMT 360
          </span>
          <span>© {YEAR} CMT 360 · ScalarCoding for MDB Group</span>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
