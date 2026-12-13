import React from 'react';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  style?: React.CSSProperties;
}

// Shimmering placeholder block shown while content loads (styles in index.css: .skeleton)
const Skeleton: React.FC<SkeletonProps> = ({ width = '100%', height = '1rem', radius = '0.375rem', style }) => (
  <span className="skeleton" aria-hidden="true" style={{ width, height, borderRadius: radius, flexShrink: 0, ...style }} />
);

export default Skeleton;
