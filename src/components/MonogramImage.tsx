import { useState } from 'react';
import { getCategoryLabel } from '../lib/format';
import { BrandMonogramMark } from './StoreLogo';

interface MonogramImageProps {
  src?: string | null;
  alt: string;
  brand?: string;
  category?: string;
  className?: string;
  imgClassName?: string;
}

export function MonogramImage({
  src,
  alt,
  brand,
  category,
  className = '',
  imgClassName = '',
}: MonogramImageProps) {
  const [hasError, setHasError] = useState(false);
  const showFallback = !src || hasError;

  if (showFallback) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#16161B] via-[#101014] to-[#0A0A0B] ${className}`}
        aria-label={alt}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 35%, rgba(212, 175, 55, 0.28), transparent 65%)',
          }}
        />
        <div className="relative z-10 flex h-20 w-24 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#0A0A0B]/70 px-3">
          <BrandMonogramMark className="h-11 w-16 text-[#D4AF37]" />
        </div>
        <div className="relative z-10 mt-3 px-3 text-center">
          {brand && (
            <p
              dir="ltr"
              className="font-luxury text-xs tracking-[0.2em] uppercase text-[#D4AF37]/85 truncate max-w-[180px]"
            >
              {brand}
            </p>
          )}
          {category && (
            <p className="mt-1 text-[11px] text-[#F8F7F4]/45">{getCategoryLabel(category)}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`h-full w-full object-cover ${imgClassName}`}
      loading="lazy"
    />
  );
}
