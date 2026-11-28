import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/**
 * Scrolls to the top of the viewport on route changes unless a URL hash (e.g. #features) is present.
 * Respects prefers-reduced-motion by using instant ("auto") scrolling instead of "smooth".
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      return;
    }

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [pathname, hash, reducedMotion]);

  return null;
}
