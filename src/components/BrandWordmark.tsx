import React from 'react';

interface BrandWordmarkProps {
  text: string;
  className?: string;
  surface?: 'dark' | 'light' | 'gold';
}

export function BrandWordmark({ text, className = '', surface = 'dark' }: BrandWordmarkProps) {
  if (!text) return null;

  const parts = text.split(/(SHOPNEXA ROBI HUB|SHOPNEXA)/g);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part === 'SHOPNEXA ROBI HUB') {
          if (surface === 'light') {
            return (
              <span key={idx} className="font-sans font-extrabold tracking-[0.03em] text-zinc-950">
                <span className="text-[#1D4ED8]">SHOP</span>
                <span>NEXA ROBI HUB</span>
              </span>
            );
          }
          if (surface === 'gold') {
            return (
              <span key={idx} className="font-sans font-extrabold tracking-[0.03em] text-zinc-950">
                SHOPNEXA ROBI HUB
              </span>
            );
          }
          return (
            <span key={idx} className="font-sans font-extrabold tracking-[0.03em] text-white">
              <span className="text-[#60A5FA]">SHOP</span>
              <span className="text-white">NEXA</span>
              <span className="text-[#F3D372]"> ROBI HUB</span>
            </span>
          );
        }

        if (part === 'SHOPNEXA') {
          if (surface === 'light') {
            return (
              <span key={idx} className="font-sans font-extrabold tracking-[0.03em] text-zinc-950">
                <span className="text-[#1D4ED8]">SHOP</span>
                <span>NEXA</span>
              </span>
            );
          }
          if (surface === 'gold') {
            return (
              <span key={idx} className="font-sans font-extrabold tracking-[0.03em] text-zinc-950">
                SHOPNEXA
              </span>
            );
          }
          return (
            <span key={idx} className="font-sans font-extrabold tracking-[0.03em] text-white">
              <span className="text-[#60A5FA]">SHOP</span>
              <span className="text-white">NEXA</span>
            </span>
          );
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}
