import React from 'react';
import { Radar } from 'lucide-react';

// CMT 360 mark (radar: a full-circle view of every contractor), in the shared .pub-logo-mark / .sb-brand-mark boxes
const Logo: React.FC<{ size?: number; box?: string; className?: string; style?: React.CSSProperties }> = ({
  size = 20,
  box,
  className = 'pub-logo-mark',
  style,
}) => (
  <span className={className} style={box ? { width: box, height: box, borderRadius: '0.55rem', ...style } : style}>
    <Radar size={size} />
  </span>
);

export default Logo;
