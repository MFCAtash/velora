import { useState, type FormEvent } from 'react';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { authErrorKey } from '../../auth/errors';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useActionButton } from '../ui/useActionButton';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const action = useActionButton();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    await action.run(async () => {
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
        return true;
      } catch (cause) {
        setError(authErrorKey(cause));
        return false;
      }
    });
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
          <Input
            id="forgot-email"
            type="email"
            label={t('auth.email')}
            autoComplete="email"
            required
            value={email}
            placeholder={t('auth.emailPlaceholder')}
            onChange={(event) => setEmail(event.target.value)}
          />

          {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

          <Button
            type="submit"
            appearance="classic"
            disabled={!email.trim()}
            status={action.status}
            labels={{
              loading: t('button.forgot.loading'),
              success: t('button.forgot.success'),
              error: t('button.forgot.error')
            }}
            suppressErrorAnnouncement
          >
            {t('auth.forgot.submit')}
          </Button>
        </form>
      )}

      <div className="auth-links">
        <Link to="/login">{t('auth.reset.backToLogin')}</Link>
      </div>
    </AuthLayout>
  );
}
