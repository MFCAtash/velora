import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { useI18n } from '../../i18n/useI18n';
import { AuthLayout } from './AuthLayout';

type VerifyState = 'idle' | 'verifying' | 'success' | 'failed' | 'missing';

export function VerifyEmailPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<VerifyState>(token ? 'verifying' : 'missing');
  const started = useRef(false);

  useEffect(() => {
    // Single-use tokens: StrictMode mounts effects twice in development, so guard the call.
    if (!token || started.current) return;
    started.current = true;

    void (async () => {
      try {
        await api.verifyEmail(token);
        setState('success');
      } catch {
        setState('failed');
      }
    })();
  }, [token]);

  return (
    <AuthLayout title={t('auth.verify.title')} subtitle={t('auth.verify.subtitle')}>
      <p role="status" aria-live="polite" className={state === 'success' ? 'auth-success' : 'auth-subtitle'}>
        {t(
          state === 'success'
            ? 'auth.verify.success'
            : state === 'failed'
              ? 'auth.verify.failed'
              : state === 'missing'
                ? 'auth.verify.missingToken'
                : 'auth.verify.verifying',
        )}
      </p>

      <Link className="button button-primary" to="/login">{t('auth.verify.loginCta')}</Link>
    </AuthLayout>
  );
}
