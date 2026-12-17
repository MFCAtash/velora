import { forwardRef } from 'react';
import { Link as RouterLink, type LinkProps, type To } from 'react-router-dom';
import { localizePath } from './locale';
import { useI18n } from './useI18n';

/**
 * Drop-in `<Link>` that keeps internal navigation inside the active language prefix:
 * Persian links stay at the root, English links stay under `/en`.
 */
function localizeTo(to: To, language: 'fa' | 'en'): To {
  if (typeof to === 'string') return localizePath(to, language);
  if (to.pathname != null) return { ...to, pathname: localizePath(to.pathname, language) };
  return to;
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, ...rest }, ref) {
  const { language } = useI18n();
  return <RouterLink ref={ref} to={localizeTo(to, language)} {...rest} />;
});
