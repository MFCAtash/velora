import { useState, type FormEvent } from 'react';
import { api } from '../../api/sdk';
import { useAuth } from '../../auth/useAuth';
import { Link } from '../../i18n/LocalizedLink';
import { useI18n } from '../../i18n/useI18n';
import { useLocalizedNavigate } from '../../i18n/useLocalizedNavigate';
import type { MessageKey } from '../../i18n/messages';
import { AuthLayout } from './AuthLayout';

export function MfaPage() {
  const { t } = useI18n();
  const navigate = useLocalizedNavigate();
  const { pendingMfa, clearPendingMfa, completeSignIn } = useAuth();

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  if (!pendingMfa) {
    return (
      <AuthLayout title={t('auth.mfa.title')}>
        <p className="auth-subtitle">{t('auth.mfa.missing')}</p>
        <Link className="button button-primary" to="/login">{t('auth.reset.backToLogin')}</Link>
      </AuthLayout>
    );
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (busy || !pendingMfa) return;

    setBusy(true);
    setError(null);
    try {
      const result = await api.login(pendingMfa.email, pendingMfa.password, code.trim());
      if (result.mfaRequired) {
        setError('auth.error.mfaInvalid');
        return;
      }

      await completeSignIn();
      navigate(pendingMfa.returnTo ?? '/garage', { replace: true });
    } catch {
      setError('auth.error.mfaInvalid');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.mfa.title')} subtitle={t('auth.mfa.subtitle')}>
      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        <label>
          <span>{t('auth.mfaCode')}</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9A-Za-z-]*"
            required
            maxLength={64}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </label>

        {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

        <button type="submit" className="button button-primary" disabled={busy || !code.trim()}>
          {busy ? '…' : t('auth.mfa.submit')}
        </button>
      </form>

      <div className="auth-links">
        <button
          type="button"
          className="link-button"
          onClick={() => {
            clearPendingMfa();
            navigate('/login');
          }}
        >
          {t('auth.reset.backToLogin')}
        </button>
      </div>
    </AuthLayout>
  );
}
