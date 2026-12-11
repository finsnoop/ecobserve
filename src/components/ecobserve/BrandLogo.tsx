import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'default' | 'white' | 'gradient';
  className?: string;
  showMark?: boolean;
}

/** Circular footprints and impact bars: sustainability made visible. */
export const BrandMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true" focusable="false">
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i} transform={`translate(32 32) rotate(${i * 45}) translate(0 -25) rotate(90) scale(.62)`}>
          <path d="M-2.4-2C-4 0-3.4 2.3-2.1 4.3C-1 6.1-1.4 7.9.1 8.8C2 9.8 3.8 8.1 3.4 6.1C3 4 1.6 3.5 2 1.2C2.4-1.4.1-3.5-2.4-2Z" fill="currentColor"/>
          <ellipse cx="-2.5" cy="-5.3" rx="1.6" ry="2.1" fill="currentColor"/>
          <ellipse cx=".6" cy="-6" rx="1.1" ry="1.55" fill="currentColor"/>
          <ellipse cx="3" cy="-5.1" rx=".95" ry="1.3" fill="currentColor"/>
          <ellipse cx="4.7" cy="-3.4" rx=".8" ry="1" fill="currentColor"/>
          <ellipse cx="5.5" cy="-1.2" rx=".65" ry=".85" fill="currentColor"/>
      </g>
    ))}
    <rect x="22" y="36" width="4.5" height="8" rx="1.3" fill="currentColor" opacity=".55"/>
    <rect x="29.5" y="31" width="4.5" height="13" rx="1.3" fill="currentColor" opacity=".8"/>
    <rect x="37" y="26" width="4.5" height="18" rx="1.3" fill="currentColor"/>
  </svg>
);

const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', variant = 'default', className = '', showMark = false }) => {
  const sizeClasses = { sm: 'text-base', md: 'text-xl', lg: 'text-2xl', xl: 'text-3xl' };
  const markSizes = { sm: 'w-8 h-8', md: 'w-10 h-10', lg: 'w-12 h-12', xl: 'w-14 h-14' };
  const color = variant === 'white' ? 'text-white' : 'text-gray-900';
  const accent = variant === 'white' ? 'text-emerald-300' : 'text-emerald-600';
  return (
    <span aria-label="Ecobserve" className={`inline-flex items-center gap-2 whitespace-nowrap ${sizeClasses[size]} ${className}`}>
      {showMark && <BrandMark className={`${markSizes[size]} ${accent} flex-shrink-0`} />}
      <span aria-hidden="true" className={`tracking-[-0.055em] ${color}`}><span className="font-semibold">eco</span><span className="font-normal italic">b</span><span className="font-normal">serve</span><span className={`font-semibold ${accent}`}>.</span></span>
    </span>
  );
};

export const getBrandName = (): string => 'EcobServe';
export const getBrandNameForFile = (): string => 'ecobserve';
export default BrandLogo;
