import { useEffect, useState } from 'react';
import { getCategoryLabel, SupportedLang } from '../lib/format';
import { BrandMonogramMark } from './StoreLogo';

interface MonogramImageProps {
  src?: string | null;
  imgKey?: string;
  alt: string;
  brand?: string;
  category?: string;
  lang?: SupportedLang;
  fit?: 'cover' | 'contain';
  loading?: 'eager' | 'lazy';
  className?: string;
  imgClassName?: string;
}

export function MonogramImage({
  src,
  imgKey,
  alt,
  brand,
  category,
  lang = 'ku',
  fit = 'cover',
  loading = 'lazy',
  className = '',
  imgClassName = '',
}: MonogramImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const showFallback = !src || hasError;

  if (showFallback) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#EFEFF1] dark:bg-[#18181B] ${className}`}
        aria-label={alt}
      >
        <div className="relative z-10 flex h-16 w-20 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white px-3 dark:border-[#27272A] dark:bg-[#09090B]">
          <BrandMonogramMark className="h-9 w-12 text-[#111111] dark:text-white" />
        </div>
        <div className="relative z-10 mt-2.5 px-3 text-center">
          {brand && (
            <p
              dir="ltr"
              className="max-w-[160px] truncate font-luxury text-[11px] tracking-[0.18em] uppercase text-[#52525B] dark:text-[#A1A1AA]"
            >
              {brand}
            </p>
          )}
          {category && (
            <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#71717A]">
              {getCategoryLabel(category, lang)}
            </p>
          )}
        </div>
      </div>
    );
  }

  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <img
      key={imgKey ?? src}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`h-full w-full ${fitClass} ${imgClassName}`}
      loading={loading}
      decoding={loading === 'eager' ? 'sync' : 'async'}
    />
  );
}
