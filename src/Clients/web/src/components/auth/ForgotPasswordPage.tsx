import { useState, type FormEvent } from 'react';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);

      try {
        const result = await api.devPasswordResetToken(email.trim());
        setDevToken(result.token);
      } catch {
        // No dev endpoint in production; the mail provider owns delivery.
      }
    } catch {
      setError('auth.error.rateLimited');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')}>
      {sent ? (
        <div className="auth-form">
          <p className="auth-success" role="status">{t('auth.forgot.sent')}</p>
          {devToken ? (
            <div className="auth-dev-token">
              <p>{t('auth.forgot.devHint')}</p>
              <Link className="button" to={`/reset-password?token=${encodeURIComponent(devToken)}`}>
                {t('auth.dev.openReset')}
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
          <label>
            <span>{t('auth.email')}</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              placeholder={t('auth.emailPlaceholder')}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

          <button type="submit" className="button button-primary" disabled={busy || !email.trim()}>
            {busy ? '…' : t('auth.forgot.submit')}
          </button>
        </form>
      )}

      <div className="auth-links">
        <Link to="/login">{t('auth.reset.backToLogin')}</Link>
      </div>
    </AuthLayout>
  );
}
