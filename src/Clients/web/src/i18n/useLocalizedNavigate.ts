import { useCallback } from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';
import { localizePath } from './locale';
import { useI18n } from './useI18n';
import { navigateWithViewTransition } from '../navigation/viewTransition';

/** `useNavigate` counterpart to `LocalizedLink`: keeps internal targets in the active language. */
export function useLocalizedNavigate(): (to: To, options?: NavigateOptions) => void {
  const { language } = useI18n();
  const navigate = useNavigate();

  return useCallback(
    (to: To, options?: NavigateOptions) => {
      const target: To =
        typeof to === 'string'
          ? localizePath(to, language)
          : to.pathname != null
            ? { ...to, pathname: localizePath(to.pathname, language) }
            : to;
      const pathname = typeof target === 'string' ? target.split(/[?#]/)[0] : target.pathname;
      navigateWithViewTransition(navigate, target, options, pathname);
    },
    [language, navigate],
  );
}
