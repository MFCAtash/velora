import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { authErrorKey } from '../../auth/errors';
import { safeReturnTo } from '../../auth/redirect';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { AuthLayout } from './AuthLayout';

type RegistrationStage = 'form' | 'verified' | 'emailQueued' | 'emailNotQueued';

export function RegisterPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'), '/garage');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<RegistrationStage>('form');
  const [error, setError] = useState<MessageKey | null>(null);
  const [resent, setResent] = useState(false);
  const [resendFailed, setResendFailed] = useState(false);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;

    if (password !== confirm) {
      setError('auth.error.mismatch');
      return;
    }

    setBusy(true);
    setError(null);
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
    } catch (cause) {
      setError(authErrorKey(cause));
    } finally {
      setBusy(false);
    }
  }

  async function resend(): Promise<void> {
    setBusy(true);
    setResent(false);
    setResendFailed(false);
    try {
      await api.resendVerificationEmail(email.trim());
      setResent(true);
    } catch {
      // The endpoint is uniform; a network/server failure is reported without claiming success.
      setResendFailed(true);
    } finally {
      setBusy(false);
    }
  }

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
            <button className="button" type="button" disabled={busy || !email.trim()} onClick={() => void resend()}>
              {t('auth.register.resendVerification')}
            </button>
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
        <label>
          <span>{t('auth.password')}</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <small className="auth-hint">{t('auth.passwordHint')}</small>
        </label>
        <label>
          <span>{t('auth.passwordConfirm')}</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </label>

        {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

        <button
          type="submit"
          className="button button-primary"
          disabled={busy || !email.trim() || !password || !confirm}
        >
          {busy ? '…' : t('auth.register.submit')}
        </button>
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
