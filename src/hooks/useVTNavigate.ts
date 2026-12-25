import { useNavigate } from 'react-router-dom';
import type { NavigateOptions, To } from 'react-router-dom';

/**
 * Navigation wrapper shared across Customer screens.
 * Routes mount immediately in-place so each page's BentoReveal / BentoScrollReveal
 * components cascade cleanly (matching Admin / Manager / Staff) without horizontal page slides.
 */
export function useVTNavigate() {
  const navigate = useNavigate();

  return (to: To | number, options?: NavigateOptions) => {
    if (typeof to === 'number') {
      navigate(to);
      return;
    }
    navigate(to, options);
  };
}
