import type React from 'react';

// Page and panel that stretch to the bottom of the viewport; the table inside scrolls (Table fill)
export const fillPage: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: 1, minHeight: 0 };
export const fillPanel: React.CSSProperties = { flex: 1, minHeight: 'min(420px, 75vh)', display: 'flex', flexDirection: 'column', overflow: 'hidden' };
