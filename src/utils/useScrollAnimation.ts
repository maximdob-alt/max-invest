import { useEffect, useRef } from 'react';

/**
 * Attach to a container ref to animate its child elements as they enter the viewport.
 * Elements with class `.scroll-reveal` will get `.visible` added when they intersect.
 *
 * Usage:
 *   const ref = useScrollAnimation();
 *   <div ref={ref}><div className="scroll-reveal">...</div></div>
 */
export function useScrollAnimation(staggerMs = 60) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const container = ref.current;
    if (!container) return;

    // If reduced motion, just make everything visible immediately
    if (prefersReducedMotion) {
      const elements = container.querySelectorAll('.scroll-reveal');
      elements.forEach((el) => el.classList.add('visible'));
      return;
    }

    const elements = container.querySelectorAll<HTMLElement>('.scroll-reveal');
    elements.forEach((el, i) => {
      el.style.transitionDelay = `${i * staggerMs}ms`;
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [staggerMs]);

  return ref;
}
