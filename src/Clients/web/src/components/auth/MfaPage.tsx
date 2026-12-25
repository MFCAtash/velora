import { useState, type FormEvent } from 'react';
import { api } from '../../api/sdk';
import { useAuth } from '../../auth/useAuth';
import { Link } from '../../i18n/LocalizedLink';
import { useI18n } from '../../i18n/useI18n';
import { useLocalizedNavigate } from '../../i18n/useLocalizedNavigate';
import type { MessageKey } from '../../i18n/messages';
import { GlowButton } from '../ui/GlowButton';
import { useActionButton } from '../ui/useActionButton';
import { AuthLayout } from './AuthLayout';

export function MfaPage() {
  const { t } = useI18n();
  const navigate = useLocalizedNavigate();
  const { pendingMfa, clearPendingMfa, completeSignIn } = useAuth();
  const action = useActionButton();

  const [code, setCode] = useState('');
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
    const pending = pendingMfa;
    if (!pending) return;
    await action.run(async () => {
      setError(null);
      try {
        const result = await api.login(pending.email, pending.password, code.trim());
        if (result.mfaRequired) {
          setError('auth.error.mfaInvalid');
          return false;
        }

        await completeSignIn();
        navigate(pending.returnTo ?? '/garage', { replace: true });
        return true;
      } catch {
        setError('auth.error.mfaInvalid');
        return false;
      }
    });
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

        <GlowButton
          type="submit"
          appearance="classic"
          disabled={!code.trim()}
          status={action.status}
          labels={{
            loading: t('button.mfa.loading'),
            success: t('button.mfa.success'),
            error: t('button.mfa.error')
          }}
          suppressErrorAnnouncement
        >
          {t('auth.mfa.submit')}
        </GlowButton>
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
