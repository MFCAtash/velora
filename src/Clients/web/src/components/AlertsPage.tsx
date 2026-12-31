import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { ApiError, api } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import { Skeleton } from './ui/Skeleton';
import { Button } from './ui/Button';
import { Checkbox } from './ui/Checkbox';
import { Input } from './ui/Input';
import { useActionButton } from './ui/useActionButton';
import { FormErrorSummary } from '../forms/FormErrorSummary';
import { FormDraftBar } from '../forms/FormDraftBar';
import { ALERT_RULE_DRAFT_KEY, alertRuleDraftStore, sameDraftFields } from '../forms/formDraft';
import {
  ALERT_RULE_EMPTY,
  ALERT_RULE_FIELDS,
  ALERT_RULE_FIELD_ORDER,
  ALERT_RULE_LABEL_KEYS,
  buildAlertRulePayload,
  focusFirstErrorField,
  formErrorId,
  formFieldId,
  hasProhibitedAlertContent,
  parseAlertRuleProblem,
  validateAlertRule,
  type AlertRuleFormValues,
  type AlertRuleTextField,
  type FieldErrors
} from '../forms/formValidation';
import { useFormDraft } from '../forms/useFormDraft';
import { createServerDraftTransport } from '../forms/serverDraftTransport';
import { clearSubmissionKey, stableIdempotencyKey, type SubmissionKeyRef } from '../forms/formSubmission';

export interface AlertRule {
  id: string;
  name: string;
  params: Record<string, string>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlertNotification {
  id: string;
  ruleId: string;
  vehicleId: string;
  title: string;
  body: string;
  eventType: string;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
}

const rulesPath = '/api/v1/catalog/me/alerts/rules';
const notificationsPath = '/api/v1/catalog/me/alerts/notifications';
const FORM_ID = 'alert-rule';

const ALERT_RULE_INPUTS: ReadonlyArray<{
  field: AlertRuleTextField;
  maxLength: number;
  required?: boolean;
}> = [
  { field: 'name', maxLength: 80, required: true },
  { field: 'query', maxLength: 120 },
  { field: 'brand', maxLength: 120 },
  { field: 'bodyType', maxLength: 120 },
  { field: 'fuelType', maxLength: 120 }
];

export function AlertsPage() {
  const { t, formatDateTime } = useI18n();
  const { user } = useAuth();
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [values, setValues] = useState<AlertRuleFormValues>(ALERT_RULE_EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const createAction = useActionButton();
  const submissionKeyRef = useRef<SubmissionKeyRef['current']>(null);

  const restoreValues = useCallback(
    (next: AlertRuleFormValues): void => {
      setValues(next);
      setFieldErrors({});
      setFormError(null);
      createAction.reset();
    },
    [createAction]
  );

  const draftTransport = useMemo(
    () => createServerDraftTransport<AlertRuleFormValues>(api),
    []
  );

  const draft = useFormDraft<AlertRuleFormValues>({
    draftKey: ALERT_RULE_DRAFT_KEY,
    owner: user?.userId ?? 'guest',
    fields: ALERT_RULE_FIELDS,
    values,
    initialValues: ALERT_RULE_EMPTY,
    onRestore: restoreValues,
    store: alertRuleDraftStore,
    transport: user ? draftTransport : undefined,
    enabled: Boolean(user),
    hasSensitiveContent: hasProhibitedAlertContent
  });

  const hasDraftContent = !sameDraftFields(values, ALERT_RULE_EMPTY, ALERT_RULE_FIELDS);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const [loadedRules, loadedNotifications] = await Promise.all([
          api.get<AlertRule[]>(rulesPath, controller.signal),
          api.get<AlertNotification[]>(`${notificationsPath}?unreadOnly=${unreadOnly}&limit=100`, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setRules(loadedRules);
        setNotifications(loadedNotifications);
        setFailed(false);
        setActionFailed(false);
        setLoginRequired(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = typeof error === 'object' && error !== null && 'status' in error ? (error as { status: number }).status : 0;
        if (status === 401) setLoginRequired(true);
        else setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [reloadKey, unreadOnly]);

  function updateField<K extends keyof AlertRuleFormValues>(
    field: K,
    value: AlertRuleFormValues[K]
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
    setFormError(null);
    setFieldErrors((current) => {
      const key = field as string;
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function createRule(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (createAction.locked) return;
    const clientErrors = validateAlertRule(values);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError(null);
      focusFirstErrorField(FORM_ID, clientErrors, ALERT_RULE_FIELD_ORDER);
      return;
    }

    await createAction.run(async () => {
      setFieldErrors({});
      setFormError(null);
      await draft.flush();
      const payload = buildAlertRulePayload(values);
      const signature = JSON.stringify(payload);
      const idempotencyKey = stableIdempotencyKey(submissionKeyRef, signature);
      try {
        await api.post(rulesPath, payload, undefined, { idempotencyKey });
        clearSubmissionKey(submissionKeyRef);
        draft.clear();
        setValues(ALERT_RULE_EMPTY);
        reload();
        return true;
      } catch (cause) {
        if (cause instanceof ApiError) {
          const parsed = parseAlertRuleProblem(cause.problem);
          if (Object.keys(parsed.fieldErrors).length > 0) {
            setFieldErrors(parsed.fieldErrors);
            focusFirstErrorField(FORM_ID, parsed.fieldErrors, ALERT_RULE_FIELD_ORDER);
          }
          if (parsed.formError) setFormError(t(parsed.formError));
          else if (Object.keys(parsed.fieldErrors).length === 0) {
            setFormError(
              cause.problem?.detail || cause.problem?.title || cause.message || t('alerts.failed')
            );
          }
        } else {
          setFormError(t('alerts.failed'));
        }
        return false;
      }
    });
  }

  async function checkRule(ruleId?: string): Promise<void> {
    setChecking(true);
    setActionFailed(false);
    try {
      if (ruleId) await api.post<number>(`${rulesPath}/${ruleId}/check`);
      else await api.post<number>('/api/v1/catalog/me/alerts/check');
      reload();
    } catch {
      // A failed mutation must not replace the loaded lists with the page-level error state.
      setActionFailed(true);
    } finally {
      setChecking(false);
    }
  }

  async function setRuleActive(ruleId: string, active: boolean): Promise<void> {
    setActionFailed(false);
    try {
      await api.put(`${rulesPath}/${ruleId}/active`, { isActive: active });
      reload();
    } catch {
      setActionFailed(true);
    }
  }

  async function removeRule(ruleId: string): Promise<void> {
    setActionFailed(false);
    try {
      await api.delete(`${rulesPath}/${ruleId}`);
      reload();
    } catch {
      setActionFailed(true);
    }
  }

  async function markRead(notificationId: string): Promise<void> {
    setActionFailed(false);
    try {
      await api.post(`${notificationsPath}/${notificationId}/read`);
      reload();
    } catch {
      setActionFailed(true);
    }
  }

  async function markAllRead(): Promise<void> {
    setActionFailed(false);
    try {
      await api.post<number>(`${notificationsPath}/read-all`);
      reload();
    } catch {
      setActionFailed(true);
    }
  }

  async function removeNotification(notificationId: string): Promise<void> {
    setActionFailed(false);
    try {
      await api.delete(`${notificationsPath}/${notificationId}`);
      reload();
    } catch {
      setActionFailed(true);
    }
  }

  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);

  if (loginRequired) {
    return (
      <>
        <main id="main-content" tabIndex={-1} className="catalog shell alerts-page" aria-labelledby="alerts-title">
          <div className="state-box">
            <h2 id="alerts-title">{t('alerts.title')}</h2>
            <p>{t('alerts.loginRequired')}</p>
            <Link className="button button-primary" to="/login?returnTo=%2Falerts">{t('auth.login.submit')}</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="catalog shell alerts-page" aria-labelledby="alerts-title">
      <div className="section-heading">
        <div>
          <h2 id="alerts-title">{t('alerts.title')}</h2>
          <p>{t('alerts.subtitle')}</p>
        </div>
        <button type="button" className="button" disabled={checking} onClick={() => void checkRule()}>{t('alerts.check')}</button>
      </div>

      {failed ? (
        <div className="state-box" role="alert">
          <p>{t('alerts.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('alerts.retry')}</button>
        </div>
      ) : actionFailed ? (
        <div className="state-box" role="alert">
          <p>{t('alerts.actionFailed')}</p>
        </div>
      ) : null}

      {loading ? (
        <Skeleton label={t('alerts.loading')} className="alerts-skeleton">
          <Skeleton decorative preset="form" variant="inline" count={5} className="alerts-create" />
          <Skeleton decorative className="alerts-rules">
            <Skeleton decorative preset="text" count={1} className="alerts-skeleton-heading" />
            <Skeleton
              decorative
              preset="card"
              variant="compact"
              count={3}
              className="saved-list alerts-skeleton-list"
            />
          </Skeleton>
          <Skeleton decorative className="alerts-inbox">
            <Skeleton decorative preset="text" count={2} className="alerts-skeleton-heading" />
            <Skeleton
              decorative
              preset="card"
              variant="compact"
              count={3}
              className="saved-list alerts-skeleton-list"
            />
          </Skeleton>
        </Skeleton>
      ) : (
        <>
          <form className="alerts-create" noValidate onSubmit={(event) => void createRule(event)}>
            <FormErrorSummary
              idPrefix={FORM_ID}
              fieldErrors={fieldErrors}
              order={ALERT_RULE_FIELD_ORDER}
              labels={ALERT_RULE_LABEL_KEYS}
              formError={formError}
              className="alerts-create-summary"
            />
            {ALERT_RULE_INPUTS.map(({ field, maxLength, required }) => {
              const errorKey = fieldErrors[field];
              const inputId = formFieldId(FORM_ID, field);
              const errorId = formErrorId(FORM_ID, field);
              return (
                <Input
                  key={field}
                  id={inputId}
                  label={t(ALERT_RULE_LABEL_KEYS[field])}
                  value={values[field]}
                  maxLength={maxLength}
                  required={required}
                  error={errorKey ? t(errorKey) : undefined}
                  errorId={errorId}
                  onChange={(event) => updateField(field, event.target.value)}
                />
              );
            })}
            <Checkbox
              label={t('alerts.active')}
              checked={values.isActive}
              onChange={(event) => updateField('isActive', event.target.checked)}
            />
            <Button
              type="submit"
              appearance="classic"
              variant="outline"
              status={createAction.status}
              labels={{
                loading: t('alerts.creating'),
                success: t('alerts.created'),
                error: t('alerts.createFailed')
              }}
              suppressErrorAnnouncement
            >
              {t('alerts.createRule')}
            </Button>
            <FormDraftBar
              status={draft.status}
              messageKey={draft.messageKey}
              hintKey={user ? 'form.draft.serverHint' : 'form.draft.cookieHint'}
              canDiscard={hasDraftContent}
              onDiscard={draft.discard}
            />
          </form>

          <section className="alerts-rules" aria-label={t('alerts.rules')}>
            <h3>{t('alerts.rules')}</h3>
            {rules.length === 0 ? <p className="muted-note">{t('alerts.rulesEmpty')}</p> : null}
            <ul className="saved-list">
              {rules.map((rule) => (
                <li key={rule.id}>
                  <button type="button" className="link-button" disabled={!rule.isActive || checking} onClick={() => void checkRule(rule.id)}>{rule.name}</button>
                  <span className="saved-params">
                    {rule.isActive ? t('alerts.active') : t('alerts.inactive')} · {Object.entries(rule.params).map(([key, value]) => `${key}: ${value}`).join(' · ')}
                  </span>
                  <button type="button" className="link-button" onClick={() => void setRuleActive(rule.id, !rule.isActive)}>
                    {rule.isActive ? t('alerts.deactivate') : t('alerts.activate')}
                  </button>
                  <button type="button" className="link-button danger-link" onClick={() => void removeRule(rule.id)}>{t('filter.saved.remove')}</button>
                </li>
              ))}
            </ul>
          </section>

          <section className="alerts-inbox" aria-label={t('alerts.notifications')}>
            <div className="recent-header">
              <h3>{t('alerts.notifications')}</h3>
              <div className="garage-vehicle-actions">
                <Checkbox
                  label={t('alerts.unreadOnly')}
                  checked={unreadOnly}
                  onChange={(event) => setUnreadOnly(event.target.checked)}
                />
                <button type="button" className="link-button" disabled={unreadOnly && unreadCount === 0} onClick={() => void markAllRead()}>{t('alerts.readAll')}</button>
              </div>
            </div>

            {notifications.length === 0 ? <p className="muted-note">{t('alerts.notificationsEmpty')}</p> : null}
            <ul className="saved-list notification-list">
              {notifications.map((notification) => (
                <li key={notification.id} className={notification.isRead ? 'is-read' : ''}>
                  <Link className="link-button" to={`/vehicles/${encodeURIComponent(notification.vehicleId)}`} onClick={() => void markRead(notification.id)}>
                    <strong>{notification.title}</strong>
                  </Link>
                  <span className="saved-params">{notification.body}</span>
                  <span className="saved-params">{formatDateTime(notification.createdAt)}</span>
                  <button type="button" className="link-button" disabled={notification.isRead} onClick={() => void markRead(notification.id)}>{t('alerts.markRead')}</button>
                  <button type="button" className="link-button danger-link" onClick={() => void removeNotification(notification.id)}>{t('filter.saved.remove')}</button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      </main>
    </>
  );
}
