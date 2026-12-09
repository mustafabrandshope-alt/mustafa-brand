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

export function InstagramButton({ label = 'ئینستاگرام' }: { label?: string }) {
  return (
    <a
      href={STORE_CONFIG.INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative inline-flex min-h-[40px] items-center gap-2 overflow-hidden rounded-lg border border-white/15 bg-[#131317] px-4 py-2 text-xs font-medium text-[#F8F7F4] transition-all hover:border-[#D4AF37] whitespace-nowrap shrink-0"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-15"
        style={{
          background:
            'linear-gradient(135deg, #f58529 0%, #dd2a7b 45%, #8134af 75%, #515bd4 100%)',
        }}
      />
      <InstagramIcon className="relative z-10 h-4 w-4 text-[#D4AF37] transition-transform duration-200 group-hover:scale-110" />
      <span className="relative z-10">{label}</span>
    </a>
  );
}
