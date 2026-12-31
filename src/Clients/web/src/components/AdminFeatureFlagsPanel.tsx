import { useId, useState, type FormEvent } from 'react';
import { ApiError } from '../api/sdk';
import {
  updateAdminFeatureFlag,
  type AdminFeatureFlagResource,
} from '../admin/adminApi';
import { refreshFeatureFlags } from '../flags/featureFlags';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Input';

interface AdminFeatureFlagsPanelProps {
  status: 'ok' | 'denied' | 'error';
  resources: AdminFeatureFlagResource[];
  onUpdated: () => void;
}

interface FlagForm {
  enabled: boolean;
  killSwitch: boolean;
  rollout: string;
  roles: string;
  description: string;
}

function parseRoles(value: string): string[] {
  return value
    .split(',')
    .map((role) => role.trim())
    .filter(Boolean);
}

function flagErrorKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return 'admin.flags.error.forbidden';
    if (error.status === 428) return 'admin.flags.error.missingPrecondition';
    if (error.status === 412) return 'admin.flags.error.preconditionFailed';
    if (error.status === 409) return 'admin.flags.error.conflict';
    if (error.status === 400) return 'admin.flags.error.invalid';
  }
  return 'admin.flags.error.failed';
}

function isConflict(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 409 || error.status === 412 || error.status === 428);
}

/**
 * Public-allowlist feature-flag panel (P2). Only the flags returned by the admin API are shown
 * (private 6C flags never appear). Every save sends the strong ETag from the detail read; a
 * stale/missing precondition closes the editor, reloads the fresh list and explains the outcome.
 */
export function AdminFeatureFlagsPanel({ status, resources, onUpdated }: AdminFeatureFlagsPanelProps) {
  const { t, formatNumber, formatDateTime } = useI18n();
  const fieldPrefix = useId();
  const [editing, setEditing] = useState<AdminFeatureFlagResource | null>(null);
  const [form, setForm] = useState<FlagForm>({
    enabled: false,
    killSwitch: false,
    rollout: '0',
    roles: '',
    description: '',
  });
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState<MessageKey | null>(null);
  const [panelMessage, setPanelMessage] = useState<{ kind: 'status' | 'alert'; key: MessageKey } | null>(null);

  function openEditor(resource: AdminFeatureFlagResource): void {
    setEditing(resource);
    setDialogError(null);
    setPanelMessage(null);
    setForm({
      enabled: resource.flag.enabled,
      killSwitch: resource.flag.killSwitch,
      rollout: String(resource.flag.rolloutPercentage),
      roles: resource.flag.allowedRoles.join(', '),
      description: resource.flag.description ?? '',
    });
  }

  function closeEditor(): void {
    if (saving) return;
    setEditing(null);
    setDialogError(null);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!editing) return;
    const rollout = Number(form.rollout);
    if (!Number.isInteger(rollout) || rollout < 0 || rollout > 100) {
      setDialogError('admin.flags.rolloutInvalid');
      return;
    }

    setSaving(true);
    setDialogError(null);
    setPanelMessage(null);
    try {
      await updateAdminFeatureFlag(
        editing.flag.key,
        {
          enabled: form.enabled,
          rolloutPercentage: rollout,
          allowedRoles: parseRoles(form.roles),
          killSwitch: form.killSwitch,
          description: form.description.trim() || null,
        },
        editing.etag,
      );
      setEditing(null);
      setPanelMessage({ kind: 'status', key: 'admin.flags.saved' });
      // Refresh the public snapshot so the new state/kill switch applies without waiting for TTL.
      void refreshFeatureFlags();
      onUpdated();
    } catch (error) {
      const key = flagErrorKey(error);
      if (isConflict(error)) {
        // Stale/missing precondition: reload the latest version instead of retrying blindly.
        setEditing(null);
        setPanelMessage({ kind: 'alert', key });
        void refreshFeatureFlags();
        onUpdated();
      } else {
        setDialogError(key);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="admin-flags" className="admin-table-card card" aria-labelledby="admin-flags-title">
      <header className="admin-card-head">
        <div>
          <h3 id="admin-flags-title">{t('admin.flags.title')}</h3>
          <p className="admin-muted">{t('admin.flags.note')}</p>
        </div>
        {status === 'ok' ? <span className="admin-count">{formatNumber(resources.length)}</span> : null}
      </header>

      {panelMessage ? (
        <p
          className={panelMessage.kind === 'alert' ? 'admin-flags-notice is-error' : 'admin-flags-notice'}
          role={panelMessage.kind === 'alert' ? 'alert' : 'status'}
        >
          {t(panelMessage.key)}
        </p>
      ) : null}

      {status === 'denied' ? (
        <p className="admin-empty">{t('admin.flags.denied')}</p>
      ) : status === 'error' ? (
        <div className="state-box" role="alert">
          <p>{t('admin.flags.loadFailed')}</p>
          <button type="button" className="button" onClick={onUpdated}>{t('admin.flags.retry')}</button>
        </div>
      ) : resources.length === 0 ? (
        <p className="admin-empty">{t('admin.flags.empty')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table admin-flags-table">
            <caption className="visually-hidden">{t('admin.flags.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin.flags.table.key')}</th>
                <th scope="col">{t('admin.flags.table.state')}</th>
                <th scope="col">{t('admin.flags.table.rollout')}</th>
                <th scope="col">{t('admin.flags.table.killSwitch')}</th>
                <th scope="col">{t('admin.flags.table.updated')}</th>
                <th scope="col">
                  <span className="visually-hidden">{t('admin.flags.table.action')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {resources.map((resource) => {
                const flag = resource.flag;
                return (
                  <tr key={flag.key}>
                    <td><code className="admin-flag-key">{flag.key}</code></td>
                    <td>
                      <span className={`admin-pill ${flag.enabled ? 'is-ok' : 'is-off'}`}>
                        {t(flag.enabled ? 'admin.flags.enabled' : 'admin.flags.disabled')}
                      </span>
                    </td>
                    <td>{`${formatNumber(flag.rolloutPercentage)}%`}</td>
                    <td>
                      <span className={`admin-pill ${flag.killSwitch ? 'is-off' : 'is-ref'}`}>
                        {t(flag.killSwitch ? 'admin.flags.killOn' : 'admin.flags.killOff')}
                      </span>
                    </td>
                    <td>
                      <span className="admin-vehicle-name">
                        {formatDateTime(flag.updatedAt)}
                        <small>{flag.updatedBy}</small>
                      </span>
                    </td>
                    <td className="admin-action">
                      <button
                        type="button"
                        className="button button-ghost"
                        onClick={() => openEditor(resource)}
                      >
                        {t('admin.flags.edit')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={editing !== null}
        title={t('admin.flags.editTitle', { key: editing?.flag.key ?? '' })}
        description={t('admin.flags.editDescription')}
        onClose={closeEditor}
        busy={saving}
        state={saving ? 'loading' : dialogError ? 'error' : 'idle'}
        status={dialogError ? t(dialogError) : saving ? t('admin.flags.saving') : undefined}
        className="admin-flag-dialog"
      >
        <form className="admin-flag-form" onSubmit={(event) => void handleSave(event)}>
          <label className="admin-flag-check">
            <input
              type="checkbox"
              checked={form.enabled}
              disabled={saving}
              onChange={(event) => setForm((current) => ({ ...current, enabled: event.target.checked }))}
            />
            <span>{t('admin.flags.field.enabled')}</span>
          </label>
          <label className="admin-flag-check">
            <input
              type="checkbox"
              checked={form.killSwitch}
              disabled={saving}
              onChange={(event) => setForm((current) => ({ ...current, killSwitch: event.target.checked }))}
            />
            <span>{t('admin.flags.field.killSwitch')}</span>
          </label>
          <Input
            id={`${fieldPrefix}-rollout`}
            label={t('admin.flags.field.rollout')}
            type="number"
            min={0}
            max={100}
            step={1}
            value={form.rollout}
            disabled={saving}
            fieldClassName="admin-flag-field"
            onChange={(event) => setForm((current) => ({ ...current, rollout: event.target.value }))}
          />
          <Input
            id={`${fieldPrefix}-roles`}
            label={t('admin.flags.field.roles')}
            hint={t('admin.flags.rolesHint')}
            value={form.roles}
            disabled={saving}
            fieldClassName="admin-flag-field"
            onChange={(event) => setForm((current) => ({ ...current, roles: event.target.value }))}
          />
          <Input
            id={`${fieldPrefix}-description`}
            label={t('admin.flags.field.description')}
            value={form.description}
            disabled={saving}
            fieldClassName="admin-flag-field"
            onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
          />
          <div className="admin-flag-actions">
            <button type="button" className="button button-ghost" disabled={saving} onClick={closeEditor}>
              {t('admin.flags.cancel')}
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? t('admin.flags.saving') : t('admin.flags.save')}
            </button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
