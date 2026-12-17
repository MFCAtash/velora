import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { authErrorKey } from '../../auth/errors';
import { safeReturnTo } from '../../auth/redirect';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { AuthLayout } from './AuthLayout';

type RegistrationStage = 'form' | 'verified' | 'emailSent';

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
      await api.requestEmailVerification(created.id);

      // Development convenience: the API can hand the token back when the mail provider is absent.
      let verified = false;
      try {
        const { token } = await api.devEmailVerificationToken(created.id);
        if (token) {
          await api.verifyEmail(token);
          verified = true;
        }
      } catch {
        // Production: no dev endpoint, the link arrives by email.
      }

      setStage(verified ? 'verified' : 'emailSent');
    } catch (cause) {
      setError(authErrorKey(cause));
    } finally {
      setBusy(false);
    }
  }

  if (stage !== 'form') {
    return (
      <AuthLayout title={t('auth.register.title')}>
        <p className="auth-success" role="status">
          {t(stage === 'verified' ? 'auth.register.successVerified' : 'auth.register.successEmail')}
        </p>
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
