import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/sdk';
import { useAuth } from '../../auth/useAuth';
import { authErrorKey } from '../../auth/errors';
import { safeReturnTo } from '../../auth/redirect';
import { Link } from '../../i18n/LocalizedLink';
import { useI18n } from '../../i18n/useI18n';
import { useLocalizedNavigate } from '../../i18n/useLocalizedNavigate';
import type { MessageKey } from '../../i18n/messages';
import { GlowButton } from '../ui/GlowButton';
import { useActionButton } from '../ui/useActionButton';
import { AuthLayout } from './AuthLayout';

export function LoginPage() {
  const { t } = useI18n();
  const navigate = useLocalizedNavigate();
  const [params] = useSearchParams();
  const { beginMfa, completeSignIn } = useAuth();
  const action = useActionButton();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);

  const returnTo = safeReturnTo(params.get('returnTo'), '/garage');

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
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error ? <p className="auth-error" role="alert">{t(error)}</p> : null}

        <GlowButton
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
        </GlowButton>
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
