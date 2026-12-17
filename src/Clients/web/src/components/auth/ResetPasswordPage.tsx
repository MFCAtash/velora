import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { authErrorKey } from '../../auth/errors';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { AuthLayout } from './AuthLayout';

export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const tokenFromUrl = params.get('token') ?? '';

  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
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
      await api.resetPassword(token.trim(), password);
      setDone(true);
    } catch (cause) {
      setError(authErrorKey(cause));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title={t('auth.reset.title')}>
        <p className="auth-success" role="status">{t('auth.reset.success')}</p>
        <Link className="button button-primary" to="/login">{t('auth.reset.backToLogin')}</Link>
      </AuthLayout>
    );
  }

  if (!tokenFromUrl) {
    return (
      <AuthLayout title={t('auth.reset.title')}>
        <p className="auth-subtitle">{t('auth.reset.missingToken')}</p>
        <Link className="button" to="/forgot-password">{t('auth.forgot.submit')}</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')}>
      <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
        <label>
          <span>{t('auth.dev.tokenLabel')}</span>
          <input value={token} onChange={(event) => setToken(event.target.value)} required maxLength={512} />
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

        <button type="submit" className="button button-primary" disabled={busy || !token.trim() || !password || !confirm}>
          {busy ? '…' : t('auth.reset.submit')}
        </button>
      </form>

      <div className="auth-links">
        <Link to="/login">{t('auth.reset.backToLogin')}</Link>
      </div>
    </AuthLayout>
  );
}
