import React from 'react';

interface BrandWordmarkProps {
  text: string;
  className?: string;
  suffixClassName?: string;
}

export function BrandWordmark({ text, className = '' }: BrandWordmarkProps) {
  if (!text) return null;

  const parts = text.split(/(SHOPNEXA)/g);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part === 'SHOPNEXA') {
          return (
            <React.Fragment key={idx}>
              <span className="text-[#1D4ED8]">SHOP</span>
              <span>NEXA</span>
            </React.Fragment>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}
