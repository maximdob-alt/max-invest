import { useEffect } from 'react';

/**
 * Attaches a global mousemove listener that updates CSS custom properties
 * --mouse-x and --mouse-y on :root. Used by the cursor glow effect in index.css.
 * Respects prefers-reduced-motion by doing nothing if the user has it enabled.
 */
export function useMouseTracker() {
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const handleMouseMove = (e: MouseEvent) => {
      document.documentElement.style.setProperty('--mouse-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--mouse-y', `${e.clientY}px`);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);
}
