import { useCallback } from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';
import { localizePath } from './locale';
import { useI18n } from './useI18n';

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
      navigate(target, options);
    },
    [language, navigate],
  );
}
