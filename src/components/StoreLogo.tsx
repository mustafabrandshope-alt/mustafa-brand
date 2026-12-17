import { useEffect, useState } from 'react';
import { getStoreLogoUrl } from '../lib/supabase';

interface StoreLogoProps {
  logoUrl?: string | null;
  cacheBust?: number;
  size?: 'sm' | 'md' | 'lg';
  inverse?: boolean;
}

export function BrandMonogramMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 76"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8 66V10H22L42 41L62 10H72V66H60V30L42 56L24 30V66H8Z"
        fill="currentColor"
      />
      <path
        d="M66 10H94C106.5 10 113 16.5 113 25.5C113 31.8 109.5 36.2 104 38.2C110.5 40 115 45.2 115 52.5C115 62.5 107.2 68 94 68H34V58H93C99.5 58 103 55.2 103 50.8C103 46.2 99.5 43.5 93 43.5H76V34H92C98 34 101 31.5 101 27.2C101 23 98 20.5 92 20.5H66V10Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function StoreLogo({ logoUrl, cacheBust, size = 'md', inverse = false }: StoreLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoSrc = logoUrl?.trim() || getStoreLogoUrl(cacheBust);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl, cacheBust]);

  const heightClass = size === 'lg' ? 'h-11' : size === 'sm' ? 'h-7' : 'h-8 sm:h-9';

  if (!imgFailed) {
    return (
      <div className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
        <img
          src={logoSrc}
          alt="Mustafa Brand"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${heightClass} w-auto max-w-[160px] object-contain ${
            inverse ? 'brightness-0 invert' : ''
          }`}
        />
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
    >
      <BrandMonogramMark
        className={`${size === 'lg' ? 'h-8 w-11' : 'h-6 w-9'} shrink-0 ${
          inverse ? 'text-white' : 'text-[#111111] dark:text-white'
        }`}
      />
      <span
        aria-hidden="true"
        className={`h-5 w-px shrink-0 ${
          inverse ? 'bg-white/25' : 'bg-[#D4D4D8] dark:bg-[#27272A]'
        }`}
      />
      <span
        className={`font-luxury font-semibold tracking-wide ${
          inverse ? 'text-white' : 'text-[#111111] dark:text-white'
        } ${size === 'lg' ? 'text-2xl' : 'text-base sm:text-lg'}`}
      >
        Mustafa Brand
      </span>
    </div>
  );
}
