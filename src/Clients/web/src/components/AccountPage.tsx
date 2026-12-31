import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from '../i18n/LocalizedLink';
import { api, ApiError, type AuthUser, type MfaEnrollmentResult, type SessionInfo } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import { Input } from './ui/Input';

export function AccountPage() {
  const { t } = useI18n();
  const { user, loading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell">
        <p role="status">{t('app.loading')}</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell">
        <div className="state-box">
          <h2>{t('account.title')}</h2>
          <p>{t('account.loginRequired')}</p>
          <Link className="button button-primary" to="/login?returnTo=%2Faccount">
            {t('auth.login.submit')}
          </Link>
        </div>
      </main>
    );
  }

  return <AccountContent key={user.userId} user={user} />;
}

function AccountContent({ user }: { user: AuthUser }) {
  const { t, formatDateTime } = useI18n();
  const { refresh, signOut } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [enrollment, setEnrollment] = useState<MfaEnrollmentResult | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaMessage, setMfaMessage] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [dataMessage, setDataMessage] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const describeError = (cause: unknown, fallback: string): string => {
    if (cause instanceof ApiError) {
      const code = cause.problem?.code;
      if (code === 'password.current_invalid') return t('account.password.currentInvalid');
      if (code === 'password.weak') return t('account.password.weak');
      if (code === 'password.breached') return t('account.password.breached');
      return cause.problem?.detail || cause.problem?.title || fallback;
    }
    return fallback;
  };

  useEffectOnce(() => {
    const controller = new AbortController();
    void api
      .listSessions(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setSessions(items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSessionsError(t('account.sessions.loadError'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setSessionsLoading(false);
      });
    return () => controller.abort();
  });

  function loadSessions(): void {
    setSessionsLoading(true);
    setSessionsError(null);
    void api
      .listSessions()
      .then((items) => setSessions(items))
      .catch(() => setSessionsError(t('account.sessions.loadError')))
      .finally(() => setSessionsLoading(false));
  }

  async function saveProfile(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (profileBusy) return;
    setProfileBusy(true);
    setProfileError(null);
    setProfileMessage(null);
    try {
      await api.updateProfile(displayName);
      await refresh();
      setProfileMessage(t('account.profile.saved'));
    } catch (cause) {
      setProfileError(describeError(cause, t('account.genericError')));
    } finally {
      setProfileBusy(false);
    }
  }

  async function changePassword(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (passwordBusy) return;
    setPasswordError(null);
    setPasswordMessage(null);
    if (newPassword !== confirmPassword) {
      setPasswordError(t('account.password.mismatch'));
      return;
    }
    setPasswordBusy(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refresh();
      setPasswordMessage(t('account.password.changed'));
    } catch (cause) {
      setPasswordError(describeError(cause, t('account.password.failed')));
    } finally {
      setPasswordBusy(false);
    }
  }

  async function startMfaEnrollment(): Promise<void> {
    if (mfaBusy) return;
    setMfaBusy(true);
    setMfaError(null);
    setMfaMessage(null);
    try {
      setEnrollment(await api.enrollMfaTotp(user.userId));
    } catch (cause) {
      setMfaError(describeError(cause, t('account.mfa.failed')));
    } finally {
      setMfaBusy(false);
    }
  }

  async function verifyMfa(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (mfaBusy) return;
    setMfaBusy(true);
    setMfaError(null);
    try {
      await api.verifyMfaTotp(user.userId, mfaCode.trim());
      setEnrollment(null);
      setMfaCode('');
      await refresh();
      setMfaMessage(t('account.mfa.enabled'));
    } catch (cause) {
      setMfaError(describeError(cause, t('account.mfa.failed')));
    } finally {
      setMfaBusy(false);
    }
  }

  async function revokeSession(id: string): Promise<void> {
    setSessionsError(null);
    try {
      await api.revokeSession(id);
      const revokedCurrent = sessions.some((session) => session.id === id && session.isCurrent);
      if (revokedCurrent) {
        await refresh();
        navigate('/login');
        return;
      }
      loadSessions();
    } catch {
      setSessionsError(t('account.sessions.revokeError'));
    }
  }

  async function exportData(): Promise<void> {
    setDataError(null);
    setDataMessage(null);
    try {
      const blob = await api.exportAccountData();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'velora-account-export.json';
      anchor.rel = 'noopener';
      anchor.click();
      URL.revokeObjectURL(url);
      setDataMessage(t('account.data.exported'));
    } catch {
      setDataError(t('account.data.exportError'));
    }
  }

  async function deleteAccount(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (deleteBusy) return;
    setDataError(null);
    setDataMessage(null);
    setDeleteBusy(true);
    try {
      await api.deleteAccount(deletePassword);
      setDeletePassword('');
      await signOut();
      navigate('/');
    } catch (cause) {
      setDataError(describeError(cause, t('account.data.deleteError')));
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="catalog shell account-page">
        <section className="page-head">
          <p className="hero-kicker">{t('account.kicker')}</p>
          <h1>{t('account.title')}</h1>
          <p className="page-lead">{t('account.lead')}</p>
        </section>

        <section className="sales-grid" aria-label={t('account.profile.title')}>
          <form className="auth-form" onSubmit={(event) => void saveProfile(event)}>
            <h3>{t('account.profile.title')}</h3>
            <p className="saved-params">
              {t('account.profile.email')}: {user.email}
            </p>
            <p className="saved-params">
              {t('account.profile.roles')}: {user.roles.join(', ') || '—'}
            </p>
            <Input
              id="account-display-name"
              label={t('account.profile.displayName')}
              value={displayName}
              maxLength={120}
              onChange={(event) => setDisplayName(event.target.value)}
            />
            {profileError ? <p className="auth-error" role="alert">{profileError}</p> : null}
            {profileMessage ? <p className="auth-success" role="status">{profileMessage}</p> : null}
            <button type="submit" className="button button-primary" disabled={profileBusy}>
              {profileBusy ? t('account.saving') : t('account.profile.save')}
            </button>
          </form>

          <form className="auth-form" onSubmit={(event) => void changePassword(event)}>
            <h3>{t('account.password.title')}</h3>
            <Input
              id="account-current-password"
              type="password"
              autoComplete="current-password"
              label={t('account.password.current')}
              value={currentPassword}
              required
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <Input
              id="account-new-password"
              type="password"
              autoComplete="new-password"
              label={t('account.password.new')}
              value={newPassword}
              required
              minLength={12}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            <Input
              id="account-confirm-password"
              type="password"
              autoComplete="new-password"
              label={t('account.password.confirm')}
              value={confirmPassword}
              required
              minLength={12}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
            {passwordError ? <p className="auth-error" role="alert">{passwordError}</p> : null}
            {passwordMessage ? <p className="auth-success" role="status">{passwordMessage}</p> : null}
            <button type="submit" className="button button-primary" disabled={passwordBusy}>
              {passwordBusy ? t('account.saving') : t('account.password.submit')}
            </button>
            <p className="cart-note">{t('account.password.hint')}</p>
          </form>
        </section>

        <section className="sales-admin" aria-label={t('account.mfa.title')}>
          <h3>{t('account.mfa.title')}</h3>
          <p className="saved-params">
            {user.mfaEnabled ? t('account.mfa.statusEnabled') : t('account.mfa.statusDisabled')}
          </p>
          {mfaError ? <p className="auth-error" role="alert">{mfaError}</p> : null}
          {mfaMessage ? <p className="auth-success" role="status">{mfaMessage}</p> : null}
          {!user.mfaEnabled && !enrollment ? (
            <button type="button" className="button button-primary" onClick={() => void startMfaEnrollment()} disabled={mfaBusy}>
              {t('account.mfa.start')}
            </button>
          ) : null}
          {enrollment ? (
            <form className="auth-form" onSubmit={(event) => void verifyMfa(event)}>
              <p className="saved-params">{t('account.mfa.scanHint')}</p>
              <p className="saved-params">
                <a href={enrollment.otpAuthUrl} rel="noreferrer">
                  {t('account.mfa.openAuthenticator')}
                </a>
              </p>
              <p className="saved-params">
                {t('account.mfa.secret')}: <code>{enrollment.base32Secret}</code>
              </p>
              <div className="saved-params">
                {t('account.mfa.recoveryCodes')}:
                <ul>
                  {enrollment.recoveryCodesOnce.map((code) => (
                    <li key={code}><code>{code}</code></li>
                  ))}
                </ul>
              </div>
              <Input
                id="account-mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                label={t('account.mfa.code')}
                value={mfaCode}
                required
                maxLength={12}
                onChange={(event) => setMfaCode(event.target.value)}
              />
              <button type="submit" className="button button-primary" disabled={mfaBusy}>
                {mfaBusy ? t('account.saving') : t('account.mfa.verify')}
              </button>
            </form>
          ) : null}
        </section>

        <section className="sales-admin" aria-label={t('account.sessions.title')}>
          <h3>{t('account.sessions.title')}</h3>
          {sessionsError ? <p className="auth-error" role="alert">{sessionsError}</p> : null}
          {sessionsLoading ? <p className="muted-note">{t('garage.loading')}</p> : null}
          {!sessionsLoading && sessions.length === 0 ? <p className="muted-note">{t('account.sessions.empty')}</p> : null}
          <ul className="saved-list">
            {sessions.map((session) => (
              <li key={session.id}>
                <strong>
                  {session.device || t('account.sessions.unknownDevice')}
                  {session.isCurrent ? ` · ${t('account.sessions.current')}` : ''}
                </strong>
                <span className="saved-params">
                  {formatDateTime(session.createdAt)} → {formatDateTime(session.expiresAt)}
                </span>
                <div className="garage-vehicle-actions">
                  <button type="button" className="link-button danger-link" onClick={() => void revokeSession(session.id)}>
                    {t('account.sessions.revoke')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="sales-admin" aria-label={t('account.data.title')}>
          <h3>{t('account.data.title')}</h3>
          {dataError ? <p className="auth-error" role="alert">{dataError}</p> : null}
          {dataMessage ? <p className="auth-success" role="status">{dataMessage}</p> : null}
          <div className="garage-vehicle-actions">
            <button type="button" className="button" onClick={() => void exportData()}>
              {t('account.data.export')}
            </button>
          </div>
          <form className="auth-form" onSubmit={(event) => void deleteAccount(event)}>
            <h4>{t('account.data.deleteTitle')}</h4>
            <p className="cart-note">{t('account.data.deleteHint')}</p>
            <Input
              id="account-delete-password"
              type="password"
              autoComplete="current-password"
              label={t('account.password.current')}
              value={deletePassword}
              required
              onChange={(event) => setDeletePassword(event.target.value)}
            />
            <button type="submit" className="button danger-link" disabled={deleteBusy}>
              {deleteBusy ? t('account.saving') : t('account.data.deleteSubmit')}
            </button>
          </form>
        </section>
      </main>
    </>
  );
}

/** Runs a mount-only effect without tripping the synchronous-setState-in-effect lint rule. */
function useEffectOnce(effect: () => void | (() => void)): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(effect, []);
}
