import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminHasRole } from '../admin/adminMetrics';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import { useLocalizedNavigate } from '../i18n/useLocalizedNavigate';
import { CommandPalette, type CommandItem } from './ui/CommandPalette';

/**
 * Header launcher for the quick-navigation palette. Shortcut: Ctrl+K / Cmd+K.
 * Items are real routes only; the palette does not expose hidden admin pages to
 * visitors who lack the staff role.
 */
export function SiteCommandPalette() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useLocalizedNavigate();
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const items = useMemo<CommandItem[]>(() => {
    const routes: { to: string; label: string; hint?: string; keywords: string[] }[] = [
      { to: '/', label: t('header.nav.home'), hint: '/', keywords: ['home', 'summer'] },
      { to: '/catalog', label: t('header.nav.catalog'), hint: '/catalog', keywords: ['catalog', 'brands'] },
      { to: '/favorites', label: t('header.nav.favorites'), hint: '/favorites', keywords: ['favorites', 'wishlist'] },
      { to: '/compare', label: t('compare.title'), hint: '/compare', keywords: ['compare'] },
      { to: '/garage', label: t('garage.title'), hint: '/garage', keywords: ['garage', 'collections'] },
      { to: '/cart', label: t('header.nav.cart'), hint: '/cart', keywords: ['cart'] },
      { to: '/sales', label: t('sales.title'), hint: '/sales', keywords: ['sales', 'quotation'] },
      { to: '/orders', label: t('orders.title'), hint: '/orders', keywords: ['orders', 'tracking'] },
      { to: '/alerts', label: t('alerts.title'), hint: '/alerts', keywords: ['alerts', 'notifications'] },
      { to: '/about', label: t('header.nav.about'), hint: '/about', keywords: ['about'] }
    ];
    if (user) {
      if (adminHasRole(user.roles)) {
        routes.push({ to: '/admin', label: t('admin.nav'), hint: '/admin', keywords: ['admin', 'staff'] });
      }
    } else {
      routes.push({ to: '/login', label: t('header.nav.account'), hint: '/login', keywords: ['login', 'register'] });
    }

    return routes.map((route) => ({
      id: `route:${route.to}`,
      label: route.label,
      hint: route.hint,
      keywords: route.keywords,
      group: t('command.group'),
      icon: route.to === '/' ? '⌂' : '›',
      run: () => navigate(route.to)
    }));
  }, [navigate, t, user]);

  return (
    <>
      <button
        type="button"
        className="header-command"
        onClick={() => setOpen(true)}
        aria-label={t('command.open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`${t('command.open')} (${t('command.shortcut')})`}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 4.5 4.5" />
        </svg>
      </button>
      <CommandPalette
        open={open}
        onClose={close}
        items={items}
        label={t('command.title')}
        placeholder={t('command.placeholder')}
        empty={t('command.empty')}
        closeLabel={t('command.close')}
        groupLabel={t('command.group')}
      />
    </>
  );
}
