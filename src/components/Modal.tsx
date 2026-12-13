import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

// Centered dialog with a blurred backdrop; closes on Esc or a backdrop click
const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; maxWidth?: string }> = ({ title, onClose, children, footer, maxWidth = '480px' }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.35)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 100, opacity: visible ? 1 : 0, transition: 'opacity 0.2s ease' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth, maxHeight: 'calc(100vh - 2rem)', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-color)', borderRadius: '1rem', border: '1px solid var(--border-color)', boxShadow: '0 24px 48px rgba(0,0,0,0.18)', transform: visible ? 'translateY(0) scale(1)' : 'translateY(8px) scale(0.97)', transition: 'transform 0.2s ease' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--text-color)' }}>{title}</h2>
          <button onClick={onClose} aria-label="Close" style={{ color: 'var(--text-color)', opacity: 0.6, display: 'flex' }}>
            <X size={20} />
          </button>
        </div>
        <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>{children}</div>
        {footer && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)', flexWrap: 'wrap' }}>{footer}</div>
        )}
      </div>
    </div>
  );
};

export default Modal;
