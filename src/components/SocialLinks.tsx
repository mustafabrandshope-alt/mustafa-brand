import { STORE_CONFIG } from '../lib/supabase';

export function InstagramIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="5.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.3" cy="6.7" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function InstagramButton({
  label = 'ئینستاگرام',
  href,
  compact = false,
  inverse = false,
}: {
  label?: string;
  href?: string;
  compact?: boolean;
  inverse?: boolean;
}) {
  return (
    <a
      href={href || STORE_CONFIG.INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={
        inverse
          ? `group inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white/10 whitespace-nowrap shrink-0 ${
              compact ? 'h-9 w-9' : 'min-h-[38px] px-4 py-2'
            }`
          : `group inline-flex items-center justify-center gap-2 rounded-full border border-[#E4E4E7] bg-white text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:hover:border-[#A1A1AA] whitespace-nowrap shrink-0 ${
              compact ? 'h-9 w-9' : 'min-h-[38px] px-4 py-2'
            }`
      }
    >
      <InstagramIcon className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
      {!compact && <span>{label}</span>}
    </a>
  );
}
