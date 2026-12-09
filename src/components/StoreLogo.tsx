import { useEffect, useState } from 'react';
import { getStoreLogoUrl } from '../lib/supabase';

interface StoreLogoProps {
  cacheBust?: number;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMonogramMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 76"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Interlocked geometric M + B inspired by the Mustafa Brand emblem */}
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

export function StoreLogo({ cacheBust, size = 'md' }: StoreLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoSrc = getStoreLogoUrl(cacheBust);

  useEffect(() => {
    setImgFailed(false);
  }, [cacheBust]);

  const heightClass = size === 'lg' ? 'h-12' : size === 'sm' ? 'h-8' : 'h-9 sm:h-10';

  if (!imgFailed) {
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src={logoSrc}
          alt="Mustafa Brand"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${heightClass} w-auto max-w-[180px] object-contain`}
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
        className={`${size === 'lg' ? 'h-9 w-12' : 'h-7 w-10'} text-[#D4AF37] shrink-0`}
      />
      <span
        className={`font-luxury font-semibold tracking-wider text-[#F8F7F4] ${
          size === 'lg' ? 'text-2xl' : 'text-lg sm:text-xl'
        }`}
      >
        Mustafa <span className="text-[#D4AF37]">Brand</span>
      </span>
    </div>
  );
}
