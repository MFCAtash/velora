import { useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { authErrorKey } from '../../auth/errors';
import { safeReturnTo } from '../../auth/redirect';
import { useAuth } from '../../auth/useAuth';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useActionButton } from '../ui/useActionButton';
import { AuthLayout } from './AuthLayout';

type RegistrationStage = 'form' | 'verified' | 'emailQueued' | 'emailNotQueued';

export function RegisterPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const returnTo = safeReturnTo(params.get('returnTo'), '/garage');

  const action = useActionButton();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [resending, setResending] = useState(false);
  const [stage, setStage] = useState<RegistrationStage>('form');
  const [error, setError] = useState<MessageKey | null>(null);
  const [resent, setResent] = useState(false);
  const [resendFailed, setResendFailed] = useState(false);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();

    if (password !== confirm) {
      setError('auth.error.mismatch');
      return;
    }

    setError(null);
    await action.run(async () => {
      try {
        const created = await api.register(email.trim(), password);

        // Development convenience: the API can hand the token back when the mail provider is absent.
        let verified = false;
        try {
          const { token } = await api.devEmailVerificationToken(created.id);
          if (token) {
            await api.verifyEmail(token);
            verified = true;
          }
        } catch {
          // Production: no dev endpoint, the verification email carries the link.
        }

        // Honest reporting: the account exists, but the email may only be queued (queued != sent).
        setStage(verified ? 'verified' : created.verificationEmailQueued ? 'emailQueued' : 'emailNotQueued');
        return true;
      } catch (cause) {
        setError(authErrorKey(cause));
        return false;
      }
    });
  }

  async function resend(): Promise<void> {
    if (resending) return;
    setResending(true);
    setResent(false);
    setResendFailed(false);
    try {
      await api.resendVerificationEmail(email.trim());
      setResent(true);
    } catch {
      // The endpoint is uniform; a network/server failure is reported without claiming success.
      setResendFailed(true);
    } finally {
      setResending(false);
    }
  }

  if (user) return <Navigate to={returnTo} replace />;

  if (stage !== 'form') {
    const messageKey =
      stage === 'verified'
        ? 'auth.register.successVerified'
        : stage === 'emailQueued'
          ? 'auth.register.successEmail'
          : 'auth.register.emailNotQueued';
    return (
      <AuthLayout title={t('auth.register.title')}>
        <p className="auth-success" role="status">
          {t(messageKey)}
        </p>
        {stage === 'emailNotQueued' ? (
          <div>
            <Button
              appearance="classic"
              variant="outline"
              type="button"
              disabled={resending || !email.trim()}
              onClick={() => void resend()}
            >
              {t('auth.register.resendVerification')}
            </Button>
            {resent ? <p className="auth-hint">{t('auth.register.resendSent')}</p> : null}
            {resendFailed ? (
              <p className="auth-error" role="alert">
                {t('auth.register.resendFailed')}
              </p>
            ) : null}
          </div>
        ) : null}
        <Link className="button button-primary" to={`/login?returnTo=${encodeURIComponent(returnTo)}`}>
          {t('auth.login.submit')}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('auth.register.title')} subtitle={t('auth.register.subtitle')}>
      <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
        <Input
          id="register-email"
          type="email"
          label={t('auth.email')}
          autoComplete="email"
          required
          value={email}
          placeholder={t('auth.emailPlaceholder')}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          id="register-password"
          type="password"
          label={t('auth.password')}
          autoComplete="new-password"
          required
          minLength={12}
          value={password}
          hint={t('auth.passwordHint')}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          id="register-confirm"
          type="password"
          label={t('auth.passwordConfirm')}
          autoComplete="new-password"
          required
          minLength={12}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />

        {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

        <Button
          type="submit"
          appearance="classic"
          disabled={!email.trim() || !password || !confirm}
          status={action.status}
          labels={{
            loading: t('button.register.loading'),
            success: t('button.register.success'),
            error: t('button.register.error')
          }}
          suppressErrorAnnouncement
        >
          {t('auth.register.submit')}
        </Button>
      </form>

      <div className="auth-links">
        <p>
          {t('auth.register.haveAccount')}{' '}
          <Link to={`/login?returnTo=${encodeURIComponent(returnTo)}`}>{t('auth.register.loginLink')}</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
