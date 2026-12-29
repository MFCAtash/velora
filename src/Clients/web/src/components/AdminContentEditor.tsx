import { useId, type FormEvent } from 'react';
import {
  ARTICLE_BLOCK_TYPES,
  blockLabelKey,
  emptyBlock,
  emptyTranslation,
  isItemBlock,
  isTextBlock,
  type ArticleBlockForm,
  type ArticleFormErrors,
  type ArticleFormState,
  type ArticleTranslationForm,
} from '../admin/contentAdminForm';
import { FormDraftBar } from '../forms/FormDraftBar';
import type { DraftStatus } from '../forms/useFormDraft';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Textarea } from './ui/Textarea';

interface AdminContentEditorProps {
  open: boolean;
  mode: 'create' | 'edit';
  form: ArticleFormState | null;
  errors: ArticleFormErrors;
  saving: boolean;
  dialogError: MessageKey | null;
  onChange: (next: ArticleFormState) => void;
  onSubmit: () => void;
  onCancel: () => void;
  draftStatus: DraftStatus;
  draftMessageKey: MessageKey | null;
  draftCanDiscard: boolean;
  onDiscardDraft: () => void;
}

/**
 * Structured editorial editor for create/update. It edits only allowlisted block types and
 * plain text fields (no raw HTML); the server re-validates every field and enforces If-Match.
 */
export function AdminContentEditor({
  open,
  mode,
  form,
  errors,
  saving,
  dialogError,
  onChange,
  onSubmit,
  onCancel,
  draftStatus,
  draftMessageKey,
  draftCanDiscard,
  onDiscardDraft,
}: AdminContentEditorProps) {
  const { t, formatNumber } = useI18n();
  const fieldPrefix = useId();

  if (!form) return null;

  function updateTranslation(index: number, patch: Partial<ArticleTranslationForm>): void {
    if (!form) return;
    onChange({
      ...form,
      translations: form.translations.map((translation, itemIndex) =>
        itemIndex === index ? { ...translation, ...patch } : translation,
      ),
    });
  }

  function updateBlock(
    translationIndex: number,
    blockIndex: number,
    patch: Partial<ArticleBlockForm>,
  ): void {
    if (!form) return;
    onChange({
      ...form,
      translations: form.translations.map((translation, itemIndex) =>
        itemIndex === translationIndex
          ? {
              ...translation,
              blocks: translation.blocks.map((block, currentBlockIndex) =>
                currentBlockIndex === blockIndex ? { ...block, ...patch } : block,
              ),
            }
          : translation,
      ),
    });
  }

  function addBlock(translationIndex: number): void {
    if (!form) return;
    const translation = form.translations[translationIndex];
    if (!translation || translation.blocks.length >= 60) return;
    updateTranslation(translationIndex, { blocks: [...translation.blocks, emptyBlock()] });
  }

  function removeBlock(translationIndex: number, blockIndex: number): void {
    if (!form) return;
    const translation = form.translations[translationIndex];
    if (!translation || translation.blocks.length <= 1) return;
    updateTranslation(translationIndex, {
      blocks: translation.blocks.filter((_, index) => index !== blockIndex),
    });
  }

  function moveBlock(translationIndex: number, blockIndex: number, direction: -1 | 1): void {
    if (!form) return;
    const translation = form.translations[translationIndex];
    if (!translation) return;
    const targetIndex = blockIndex + direction;
    if (targetIndex < 0 || targetIndex >= translation.blocks.length) return;
    const blocks = [...translation.blocks];
    const [moved] = blocks.splice(blockIndex, 1);
    if (!moved) return;
    blocks.splice(targetIndex, 0, moved);
    updateTranslation(translationIndex, { blocks });
  }

  function addTranslation(): void {
    if (!form || form.translations.length >= 2) return;
    const locales = new Set(form.translations.map((translation) => translation.locale));
    if (locales.has('fa') && locales.has('en')) return;
    const nextLocale = locales.has('fa') ? 'en' : 'fa';
    onChange({ ...form, translations: [...form.translations, emptyTranslation(nextLocale)] });
  }

  function removeTranslation(translationIndex: number): void {
    if (!form || form.translations.length <= 1) return;
    onChange({
      ...form,
      translations: form.translations.filter((_, index) => index !== translationIndex),
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (saving) return;
    onSubmit();
  }

  const canAddTranslation =
    form.translations.length < 2 &&
    !(form.translations.some((translation) => translation.locale === 'fa') &&
      form.translations.some((translation) => translation.locale === 'en'));

  return (
    <Dialog
      open={open}
      title={t(mode === 'create' ? 'admin.content.editor.createTitle' : 'admin.content.editor.editTitle')}
      description={t(
        mode === 'create'
          ? 'admin.content.editor.createDescription'
          : 'admin.content.editor.editDescription',
      )}
      onClose={onCancel}
      busy={saving}
      state={saving ? 'loading' : dialogError ? 'error' : 'idle'}
      status={
        dialogError
          ? t(dialogError)
          : saving
            ? t('admin.content.editor.saving')
            : undefined
      }
      className="admin-content-editor-dialog"
    >
      <form className="admin-content-editor-form" onSubmit={handleSubmit}>
        <FormDraftBar
          status={draftStatus}
          messageKey={draftMessageKey}
          hintKey="form.draft.serverHint"
          canDiscard={draftCanDiscard}
          onDiscard={onDiscardDraft}
          className="admin-content-draft"
        />
        {errors.translations ? (
          <p className="admin-content-field-error" role="alert">{t(errors.translations)}</p>
        ) : null}

        {form.translations.map((translation, translationIndex) => {
          const translationPrefix = `translations.${translationIndex}`;
          const localeLabel = t(
            translation.locale === 'fa'
              ? 'admin.content.editor.localeFa'
              : 'admin.content.editor.localeEn',
          );
          const idBase = `${fieldPrefix}-tr-${translationIndex}`;
          return (
            <fieldset key={translationIndex} className="admin-content-translation">
              <legend>
                <span>{t('admin.content.editor.translation', { locale: localeLabel })}</span>
                {form.translations.length > 1 ? (
                  <button
                    type="button"
                    className="button button-ghost admin-content-inline-action"
                    disabled={saving}
                    onClick={() => removeTranslation(translationIndex)}
                  >
                    {t('admin.content.editor.removeTranslation')}
                  </button>
                ) : null}
              </legend>

              <div className="admin-content-editor-grid">
                <Select
                  id={`${idBase}-locale`}
                  label={t('admin.content.editor.locale')}
                  value={translation.locale}
                  disabled={saving}
                  error={errors[`${translationPrefix}.locale`] ? t(errors[`${translationPrefix}.locale`]!) : undefined}
                  options={[
                    { value: 'fa', label: t('admin.content.editor.localeFa') },
                    { value: 'en', label: t('admin.content.editor.localeEn') },
                  ]}
                  onChange={(event) => updateTranslation(translationIndex, { locale: event.target.value })}
                />
                <Input
                  id={`${idBase}-slug`}
                  label={t('admin.content.editor.slug')}
                  hint={t('admin.content.editor.slugHint')}
                  value={translation.slug}
                  disabled={saving}
                  autoComplete="off"
                  spellCheck={false}
                  error={errors[`${translationPrefix}.slug`] ? t(errors[`${translationPrefix}.slug`]!) : undefined}
                  onChange={(event) => updateTranslation(translationIndex, { slug: event.target.value })}
                />
              </div>

              <Input
                id={`${idBase}-title`}
                label={t('admin.content.editor.title')}
                value={translation.title}
                disabled={saving}
                error={errors[`${translationPrefix}.title`] ? t(errors[`${translationPrefix}.title`]!) : undefined}
                onChange={(event) => updateTranslation(translationIndex, { title: event.target.value })}
              />

              <Textarea
                id={`${idBase}-summary`}
                label={t('admin.content.editor.summary')}
                value={translation.summary}
                rows={2}
                disabled={saving}
                error={errors[`${translationPrefix}.summary`] ? t(errors[`${translationPrefix}.summary`]!) : undefined}
                onChange={(event) => updateTranslation(translationIndex, { summary: event.target.value })}
              />

              <div className="admin-content-blocks">
                <div className="admin-content-blocks-head">
                  <strong>{t('admin.content.editor.blocks')}</strong>
                  <button
                    type="button"
                    className="button button-ghost"
                    disabled={saving || translation.blocks.length >= 60}
                    onClick={() => addBlock(translationIndex)}
                  >
                    {t('admin.content.editor.addBlock')}
                  </button>
                </div>
                {errors[`${translationPrefix}.blocks`] ? (
                  <p className="admin-content-field-error" role="alert">
                    {t(errors[`${translationPrefix}.blocks`]!)}
                  </p>
                ) : null}

                {translation.blocks.map((block, blockIndex) => {
                  const blockPrefix = `${translationPrefix}.blocks.${blockIndex}`;
                  const blockIdBase = `${idBase}-block-${blockIndex}`;
                  const blockLabel = t(blockLabelKey(block.type));
                  return (
                    <div key={blockIndex} className="admin-content-block">
                      <div className="admin-content-block-head">
                        <strong>
                          {t('admin.content.editor.block', { index: formatNumber(blockIndex + 1) })}
                          {' · '}
                          {blockLabel}
                        </strong>
                        <div className="admin-content-block-tools">
                          <button
                            type="button"
                            className="button button-ghost admin-content-block-btn"
                            disabled={saving || blockIndex === 0}
                            onClick={() => moveBlock(translationIndex, blockIndex, -1)}
                          >
                            {t('admin.content.editor.moveUp')}
                          </button>
                          <button
                            type="button"
                            className="button button-ghost admin-content-block-btn"
                            disabled={saving || blockIndex === translation.blocks.length - 1}
                            onClick={() => moveBlock(translationIndex, blockIndex, 1)}
                          >
                            {t('admin.content.editor.moveDown')}
                          </button>
                          <button
                            type="button"
                            className="button button-ghost admin-content-block-btn"
                            disabled={saving || translation.blocks.length <= 1}
                            onClick={() => removeBlock(translationIndex, blockIndex)}
                          >
                            {t('admin.content.editor.removeBlock')}
                          </button>
                        </div>
                      </div>

                      <Select
                        id={`${blockIdBase}-type`}
                        label={t('admin.content.editor.blockType')}
                        value={block.type}
                        disabled={saving}
                        error={errors[`${blockPrefix}.type`] ? t(errors[`${blockPrefix}.type`]!) : undefined}
                        options={ARTICLE_BLOCK_TYPES.map((type) => ({
                          value: type,
                          label: t(blockLabelKey(type)),
                        }))}
                        onChange={(event) => updateBlock(translationIndex, blockIndex, { type: event.target.value })}
                      />

                      {isTextBlock(block.type) ? (
                        <Textarea
                          id={`${blockIdBase}-text`}
                          label={t('admin.content.editor.blockText')}
                          value={block.text}
                          rows={3}
                          disabled={saving}
                          error={errors[`${blockPrefix}.text`] ? t(errors[`${blockPrefix}.text`]!) : undefined}
                          onChange={(event) => updateBlock(translationIndex, blockIndex, { text: event.target.value })}
                        />
                      ) : null}

                      {block.type === 'heading' ? (
                        <Select
                          id={`${blockIdBase}-level`}
                          label={t('admin.content.editor.blockLevel')}
                          value={String(block.level)}
                          disabled={saving}
                          error={errors[`${blockPrefix}.level`] ? t(errors[`${blockPrefix}.level`]!) : undefined}
                          options={[
                            { value: '2', label: t('admin.content.editor.level2') },
                            { value: '3', label: t('admin.content.editor.level3') },
                          ]}
                          onChange={(event) =>
                            updateBlock(translationIndex, blockIndex, {
                              level: event.target.value === '3' ? 3 : 2,
                            })
                          }
                        />
                      ) : null}

                      {block.type === 'quote' ? (
                        <Input
                          id={`${blockIdBase}-source`}
                          label={t('admin.content.editor.source')}
                          value={block.source}
                          disabled={saving}
                          error={errors[`${blockPrefix}.source`] ? t(errors[`${blockPrefix}.source`]!) : undefined}
                          onChange={(event) => updateBlock(translationIndex, blockIndex, { source: event.target.value })}
                        />
                      ) : null}

                      {block.type === 'callout' ? (
                        <Input
                          id={`${blockIdBase}-label`}
                          label={t('admin.content.editor.label')}
                          value={block.label}
                          disabled={saving}
                          error={errors[`${blockPrefix}.label`] ? t(errors[`${blockPrefix}.label`]!) : undefined}
                          onChange={(event) => updateBlock(translationIndex, blockIndex, { label: event.target.value })}
                        />
                      ) : null}

                      {isItemBlock(block.type) ? (
                        <Textarea
                          id={`${blockIdBase}-items`}
                          label={t('admin.content.editor.blockItems')}
                          value={block.items}
                          rows={3}
                          disabled={saving}
                          error={errors[`${blockPrefix}.items`] ? t(errors[`${blockPrefix}.items`]!) : undefined}
                          onChange={(event) => updateBlock(translationIndex, blockIndex, { items: event.target.value })}
                        />
                      ) : null}

                      {block.type === 'metrics' ? (
                        <Input
                          id={`${blockIdBase}-label`}
                          label={t('admin.content.editor.label')}
                          value={block.label}
                          disabled={saving}
                          error={errors[`${blockPrefix}.label`] ? t(errors[`${blockPrefix}.label`]!) : undefined}
                          onChange={(event) => updateBlock(translationIndex, blockIndex, { label: event.target.value })}
                        />
                      ) : null}

                      {block.type === 'image' ? (
                        <>
                          <Input
                            id={`${blockIdBase}-media-url`}
                            label={t('admin.content.editor.mediaUrl')}
                            value={block.mediaUrl}
                            disabled={saving}
                            autoComplete="off"
                            spellCheck={false}
                            error={
                              errors[`${blockPrefix}.mediaUrl`] ? t(errors[`${blockPrefix}.mediaUrl`]!) : undefined
                            }
                            onChange={(event) =>
                              updateBlock(translationIndex, blockIndex, { mediaUrl: event.target.value })
                            }
                          />
                          <Input
                            id={`${blockIdBase}-media-alt`}
                            label={t('admin.content.editor.mediaAlt')}
                            value={block.mediaAlt}
                            disabled={saving}
                            error={
                              errors[`${blockPrefix}.mediaAlt`] ? t(errors[`${blockPrefix}.mediaAlt`]!) : undefined
                            }
                            onChange={(event) =>
                              updateBlock(translationIndex, blockIndex, { mediaAlt: event.target.value })
                            }
                          />
                          <Input
                            id={`${blockIdBase}-caption`}
                            label={t('admin.content.editor.caption')}
                            value={block.caption}
                            disabled={saving}
                            error={
                              errors[`${blockPrefix}.caption`] ? t(errors[`${blockPrefix}.caption`]!) : undefined
                            }
                            onChange={(event) =>
                              updateBlock(translationIndex, blockIndex, { caption: event.target.value })
                            }
                          />
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        {canAddTranslation ? (
          <button
            type="button"
            className="button button-ghost"
            disabled={saving}
            onClick={addTranslation}
          >
            {t('admin.content.editor.addTranslation')}
          </button>
        ) : null}

        {mode === 'edit' ? (
          <Input
            id={`${fieldPrefix}-change-summary`}
            label={t('admin.content.editor.changeSummary')}
            value={form.changeSummary}
            disabled={saving}
            error={errors.changeSummary ? t(errors.changeSummary) : undefined}
            onChange={(event) => onChange({ ...form, changeSummary: event.target.value })}
          />
        ) : null}

        <div className="admin-content-editor-actions">
          <button type="button" className="button button-ghost" disabled={saving} onClick={onCancel}>
            {t('admin.content.editor.cancel')}
          </button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? t('admin.content.editor.saving') : t('admin.content.editor.save')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
