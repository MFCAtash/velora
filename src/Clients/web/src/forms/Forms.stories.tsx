import { useState, type CSSProperties, type FormEvent } from 'react';
import preview from '../../.storybook/preview';
import { useI18n } from '../i18n/useI18n';
import { FormDraftBar } from './FormDraftBar';
import { FormErrorSummary } from './FormErrorSummary';
import {
  createCookieDraftStore,
  createMemoryDraftStore,
  sameDraftFields,
  type DraftStore
} from './formDraft';
import {
  ALERT_RULE_EMPTY,
  ALERT_RULE_FIELDS,
  ALERT_RULE_FIELD_ORDER,
  ALERT_RULE_LABEL_KEYS,
  focusFirstErrorField,
  formErrorId,
  formFieldId,
  hasProhibitedAlertContent,
  validateAlertRule,
  type AlertRuleFormValues,
  type AlertRuleTextField,
  type FieldErrors
} from './formValidation';
import { useFormDraft, type DraftStatus } from './useFormDraft';

const meta = preview.meta({
  title: 'UI/Forms',
  parameters: { layout: 'padded' }
});

const storyStack: CSSProperties = {
  display: 'grid',
  gap: 16,
  width: 'min(720px, 100%)',
  minWidth: 0
};

const storyCookieStore = createCookieDraftStore('velora_story_form_draft');
const storyMemoryStore = createMemoryDraftStore();

const HARNESS_FORM_ID = 'story-alert-rule';
const HARNESS_INPUTS: ReadonlyArray<{ field: AlertRuleTextField; maxLength: number; required?: boolean }> = [
  { field: 'name', maxLength: 80, required: true },
  { field: 'query', maxLength: 120 },
  { field: 'brand', maxLength: 120 },
  { field: 'bodyType', maxLength: 120 },
  { field: 'fuelType', maxLength: 120 }
];

export const ErrorSummary = meta.story({
  render: function ErrorSummaryStory() {
    const { t } = useI18n();
    return (
      <form className="auth-form" style={storyStack} noValidate>
        <FormErrorSummary
          idPrefix="story-summary"
          fieldErrors={{
            name: 'form.error.alerts.nameRequired',
            brand: 'form.error.alerts.prohibitedContent'
          }}
          order={ALERT_RULE_FIELD_ORDER}
          labels={ALERT_RULE_LABEL_KEYS}
          formError={t('form.error.alerts.tooManyRules')}
        />
        <div className="form-field">
          <label htmlFor={formFieldId('story-summary', 'name')}>{t('alerts.ruleName')}</label>
          <input
            id={formFieldId('story-summary', 'name')}
            aria-invalid="true"
            aria-describedby={formErrorId('story-summary', 'name')}
          />
          <p className="field-error" id={formErrorId('story-summary', 'name')}>
            <span className="field-error-icon" aria-hidden="true">!</span>
            {t('form.error.alerts.nameRequired')}
          </p>
        </div>
        <div className="form-field">
          <label htmlFor={formFieldId('story-summary', 'brand')}>{t('filter.suggestion.brand')}</label>
          <input
            id={formFieldId('story-summary', 'brand')}
            aria-invalid="true"
            aria-describedby={formErrorId('story-summary', 'brand')}
          />
          <p className="field-error" id={formErrorId('story-summary', 'brand')}>
            <span className="field-error-icon" aria-hidden="true">!</span>
            {t('form.error.alerts.prohibitedContent')}
          </p>
        </div>
      </form>
    );
  }
});

const draftStates: ReadonlyArray<{
  status: DraftStatus;
  messageKey:
    | 'form.draft.saving'
    | 'form.draft.saved'
    | 'form.draft.restored'
    | 'form.draft.blocked'
    | 'form.draft.saveFailed'
    | 'form.draft.loadFailed';
  canDiscard: boolean;
}> = [
  { status: 'saving', messageKey: 'form.draft.saving', canDiscard: true },
  { status: 'saved', messageKey: 'form.draft.saved', canDiscard: true },
  { status: 'restored', messageKey: 'form.draft.restored', canDiscard: true },
  { status: 'blocked', messageKey: 'form.draft.blocked', canDiscard: true },
  { status: 'error', messageKey: 'form.draft.saveFailed', canDiscard: false }
];

export const DraftStates = meta.story({
  render: () => (
    <div style={storyStack}>
      {draftStates.map((entry) => (
        <FormDraftBar
          key={`${entry.status}-cookie`}
          status={entry.status}
          messageKey={entry.messageKey}
          hintKey="form.draft.cookieHint"
          canDiscard={entry.canDiscard}
          onDiscard={() => undefined}
        />
      ))}
      <FormDraftBar
        status="saved"
        messageKey="form.draft.saved"
        hintKey="form.draft.memoryHint"
        canDiscard
        onDiscard={() => undefined}
      />
    </div>
  )
});

function DraftHarnessForm({ store }: { store: DraftStore }) {
  const { t } = useI18n();
  const [values, setValues] = useState<AlertRuleFormValues>(ALERT_RULE_EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const draft = useFormDraft<AlertRuleFormValues>({
    draftKey: 'story-alert-rule',
    owner: 'story-user',
    fields: ALERT_RULE_FIELDS,
    values,
    initialValues: ALERT_RULE_EMPTY,
    onRestore: (next) => {
      setValues(next);
      setFieldErrors({});
      setSubmitted(false);
    },
    store,
    hasSensitiveContent: hasProhibitedAlertContent
  });

  const hasContent = !sameDraftFields(values, ALERT_RULE_EMPTY, ALERT_RULE_FIELDS);

  function updateField<K extends keyof AlertRuleFormValues>(
    field: K,
    value: AlertRuleFormValues[K]
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
    setSubmitted(false);
    setFieldErrors((current) => {
      const key = field as string;
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    const errors = validateAlertRule(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitted(false);
      focusFirstErrorField(HARNESS_FORM_ID, errors, ALERT_RULE_FIELD_ORDER);
      return;
    }
    draft.clear();
    setValues(ALERT_RULE_EMPTY);
    setFieldErrors({});
    setSubmitted(true);
  }

  return (
    <form className="alerts-create" style={storyStack} noValidate onSubmit={submit}>
      <FormErrorSummary
        idPrefix={HARNESS_FORM_ID}
        fieldErrors={fieldErrors}
        order={ALERT_RULE_FIELD_ORDER}
        labels={ALERT_RULE_LABEL_KEYS}
      />
      {HARNESS_INPUTS.map(({ field, maxLength, required }) => {
        const errorKey = fieldErrors[field];
        const inputId = formFieldId(HARNESS_FORM_ID, field);
        const errorId = formErrorId(HARNESS_FORM_ID, field);
        return (
          <div className="form-field" key={field}>
            <label htmlFor={inputId}>{t(ALERT_RULE_LABEL_KEYS[field])}</label>
            <input
              id={inputId}
              value={values[field]}
              maxLength={maxLength}
              required={required}
              aria-invalid={errorKey ? true : undefined}
              aria-describedby={errorKey ? errorId : undefined}
              onChange={(event) => updateField(field, event.target.value)}
            />
            {errorKey ? (
              <p className="field-error" id={errorId}>
                <span className="field-error-icon" aria-hidden="true">!</span>
                {t(errorKey)}
              </p>
            ) : null}
          </div>
        );
      })}
      <button type="submit" className="button button-primary">
        {t('alerts.createRule')}
      </button>
      <FormDraftBar
        status={draft.status}
        messageKey={draft.messageKey}
        hintKey={store === storyMemoryStore ? 'form.draft.memoryHint' : 'form.draft.cookieHint'}
        canDiscard={hasContent}
        onDiscard={draft.discard}
      />
      {submitted ? <p className="auth-success" role="status">{t('alerts.created')}</p> : null}
    </form>
  );
}

function RemountHarness({ store }: { store: DraftStore }) {
  const [hostKey, setHostKey] = useState(0);
  return (
    <div style={storyStack} data-testid="forms-harness">
      <div className="ui-row">
        <button
          type="button"
          className="button"
          data-testid="remount-form"
          onClick={() => setHostKey((key) => key + 1)}
        >
          Remount form
        </button>
      </div>
      <DraftHarnessForm key={hostKey} store={store} />
    </div>
  );
}

export const HarnessCookie = meta.story({
  name: 'Cookie draft harness',
  render: () => <RemountHarness store={storyCookieStore} />
});

export const HarnessMemory = meta.story({
  name: 'Memory draft harness',
  render: () => <RemountHarness store={storyMemoryStore} />
});
