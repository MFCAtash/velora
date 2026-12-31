import { forwardRef, type MouseEvent } from 'react';
import { Link as RouterLink, useHref, useLocation, useNavigate, type LinkProps, type To } from 'react-router-dom';
import { localizePath } from './locale';
import { useI18n } from './useI18n';
import { navigateWithViewTransition } from '../navigation/viewTransition';

/**
 * Drop-in `<Link>` that keeps internal navigation inside the active language prefix:
 * Persian links stay at the root, English links stay under `/en`.
 *
 * Plain left-clicks are handled locally so the route chunk can be preloaded and
 * the router update can run inside `document.startViewTransition()`. Modified
 * clicks, external URLs, downloads and new-tab targets keep native behaviour.
 */
function localizeTo(to: To, language: 'fa' | 'en'): To {
  if (typeof to === 'string') return localizePath(to, language);
  if (to.pathname != null) return { ...to, pathname: localizePath(to.pathname, language) };
  return to;
}

function isPlainLeftClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.currentTarget.hasAttribute('download') &&
    (event.currentTarget.target === '' || event.currentTarget.target === '_self')
  );
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, onClick, replace, state, preventScrollReset, reloadDocument, target, ...rest },
  ref
) {
  const { language } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const localized = localizeTo(to, language);
  const href = useHref(localized);
  const nextUrl = new URL(href, 'http://velora.local');
  const sameLocation =
    nextUrl.pathname === location.pathname &&
    nextUrl.search === location.search &&
    nextUrl.hash === location.hash;

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (reloadDocument || !isPlainLeftClick(event)) return;
    if (nextUrl.origin !== 'http://velora.local') return;

    event.preventDefault();
    navigateWithViewTransition(
      navigate,
      localized,
      { replace: replace ?? sameLocation, state, preventScrollReset },
      nextUrl.pathname
    );
  };

  return (
    <RouterLink
      ref={ref}
      to={localized}
      replace={replace}
      state={state}
      preventScrollReset={preventScrollReset}
      reloadDocument={reloadDocument}
      target={target}
      onClick={handleClick}
      {...rest}
    />
  );
});