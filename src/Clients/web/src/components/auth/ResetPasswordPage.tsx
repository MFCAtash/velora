import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../i18n/LocalizedLink';
import { api } from '../../api/sdk';
import { authErrorKey } from '../../auth/errors';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useActionButton } from '../ui/useActionButton';
import { AuthLayout } from './AuthLayout';

export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const tokenFromUrl = params.get('token') ?? '';

  const action = useActionButton();
  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (password !== confirm) {
      setError('auth.error.mismatch');
      return;
    }

    setError(null);
    await action.run(async () => {
      try {
        await api.resetPassword(token.trim(), password);
        setDone(true);
        return true;
      } catch (cause) {
        setError(authErrorKey(cause));
        return false;
      }
    });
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
        <Input
          id="reset-token"
          label={t('auth.dev.tokenLabel')}
          value={token}
          onChange={(event) => setToken(event.target.value)}
          required
          maxLength={512}
        />
        <Input
          id="reset-password"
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
          id="reset-confirm"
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
          disabled={!token.trim() || !password || !confirm}
          status={action.status}
          labels={{
            loading: t('button.reset.loading'),
            success: t('button.reset.success'),
            error: t('button.reset.error')
          }}
          suppressErrorAnnouncement
        >
          {t('auth.reset.submit')}
        </Button>
      </form>

      <div className="auth-links">
        <Link to="/login">{t('auth.reset.backToLogin')}</Link>
      </div>
    </AuthLayout>
  );
}
