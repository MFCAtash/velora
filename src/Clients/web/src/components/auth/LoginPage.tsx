import { useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/sdk';
import { useAuth } from '../../auth/useAuth';
import { authErrorKey } from '../../auth/errors';
import { safeReturnTo } from '../../auth/redirect';
import { Link } from '../../i18n/LocalizedLink';
import { useI18n } from '../../i18n/useI18n';
import { useLocalizedNavigate } from '../../i18n/useLocalizedNavigate';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useActionButton } from '../ui/useActionButton';
import { AuthLayout } from './AuthLayout';

export function LoginPage() {
  const { t } = useI18n();
  const navigate = useLocalizedNavigate();
  const [params] = useSearchParams();
  const { user, beginMfa, completeSignIn } = useAuth();
  const action = useActionButton();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);

  const returnTo = safeReturnTo(params.get('returnTo'), '/garage');

  if (user) return <Navigate to={returnTo} replace />;

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    await action.run(async () => {
      setError(null);
      try {
        const result = await api.login(email.trim(), password);
        if (result.mfaRequired) {
          beginMfa({ email: email.trim(), password, returnTo });
          navigate('/mfa');
          return true;
        }

        await completeSignIn();
        navigate(returnTo, { replace: true });
        return true;
      } catch (cause) {
        setError(authErrorKey(cause));
        throw cause;
      }
    });
  }

  return (
    <AuthLayout title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
        <Input
          id="login-email"
          type="email"
          label={t('auth.email')}
          autoComplete="email"
          required
          value={email}
          placeholder={t('auth.emailPlaceholder')}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          id="login-password"
          type="password"
          label={t('auth.password')}
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

        <Button
          type="submit"
          appearance="classic"
          disabled={!email.trim() || !password}
          status={action.status}
          labels={{
            loading: t('button.login.loading'),
            success: t('button.login.success'),
            error: t('button.login.error')
          }}
          suppressErrorAnnouncement
        >
          {t('auth.login.submit')}
        </Button>
      </form>

      <div className="auth-links">
        <Link to="/forgot-password">{t('auth.login.forgot')}</Link>
        <p>
          {t('auth.login.noAccount')}{' '}
          <Link to={`/register?returnTo=${encodeURIComponent(returnTo)}`}>{t('auth.login.registerLink')}</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
