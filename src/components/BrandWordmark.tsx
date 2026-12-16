import React from 'react';

interface BrandWordmarkProps {
  text: string;
  className?: string;
  surface?: 'dark' | 'light' | 'gold';
  variant?: 'inline' | 'header';
}

export function BrandWordmark({
  text,
  className = '',
  surface = 'light',
  variant = 'inline',
}: BrandWordmarkProps) {
  if (!text) return null;

  const parts = text.split(/(SHOPNEXA ROBI HUB|SHOPNEXA)/g);
  const weightClass =
    variant === 'header'
      ? 'font-brand font-black uppercase tracking-[0.01em] leading-none'
      : 'font-extrabold tracking-[0.01em]';

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part === 'SHOPNEXA ROBI HUB') {
          if (surface === 'dark') {
            return (
              <span key={idx} className={weightClass}>
                <span className="text-[#FB3768]">SHOPNEXA</span>
                <span className="text-white"> ROBI HUB</span>
              </span>
            );
          }
          return (
            <span key={idx} className={weightClass}>
              <span className="text-[#E11D48]">SHOPNEXA</span>
              <span className="text-[#11245C]"> ROBI HUB</span>
            </span>
          );
        }

        if (part === 'SHOPNEXA') {
          if (surface === 'dark') {
            return (
              <span key={idx} className={weightClass}>
                <span className="text-[#FB3768]">SHOPNEXA</span>
              </span>
            );
          }
          return (
            <span key={idx} className={weightClass}>
              <span className="text-[#E11D48]">SHOPNEXA</span>
            </span>
          );
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}
