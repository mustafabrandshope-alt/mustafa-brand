import { useEffect, useRef, useState } from 'react';

export function useAutoHideOnScroll(forceVisible = false): boolean {
  const [visible, setVisible] = useState(true);
  const lastScrollYRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY || window.pageYOffset || 0;

    const updateVisibility = () => {
      rafIdRef.current = null;
      const currentY = window.scrollY || window.pageYOffset || 0;

      if (currentY <= 80) {
        lastScrollYRef.current = currentY;
        setVisible((prev) => (prev ? prev : true));
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) < 12) return;

      const nextVisible = delta < 0;
      lastScrollYRef.current = currentY;
      setVisible((prev) => (prev === nextVisible ? prev : nextVisible));
    };

    const handleScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(updateVisibility);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  return forceVisible || visible;
}
