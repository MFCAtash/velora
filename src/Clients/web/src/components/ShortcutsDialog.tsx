import { useId } from 'react';
import { createPortal } from 'react-dom';
import { closeShortcuts, useShortcutsOpen } from '../experience/shortcuts';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { useModalDialog } from './ui/useModalDialog';

interface ShortcutRow {
  keys: MessageKey;
  description: MessageKey;
}

const shortcuts: readonly ShortcutRow[] = [
  { keys: 'shortcuts.key.command', description: 'shortcuts.commandPalette' },
  { keys: 'shortcuts.key.help', description: 'shortcuts.help' },
  { keys: 'shortcuts.key.escape', description: 'shortcuts.escape' },
  { keys: 'shortcuts.key.undo', description: 'shortcuts.undo' }
];

/**
 * Discoverable keyboard-shortcut reference (`?`). Mirrors the shortcuts that
 * are actually wired in the app: Ctrl/Cmd+K palette, `?` this dialog, Escape
 * for dialogs/focus mode, and Ctrl/Cmd+Z for the latest undoable toast action.
 */
export function ShortcutsDialog() {
  const { t } = useI18n();
  const isOpen = useShortcutsOpen();
  const { dialogRef, initialFocusRef } = useModalDialog(isOpen, closeShortcuts);
  const titleId = useId();
  const descriptionId = useId();

  if (!isOpen) return null;

  const content = (
    <div
      className="privacy-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeShortcuts();
      }}
    >
      <div
        ref={dialogRef}
        className="privacy-dialog shortcuts-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-shortcuts-dialog="true"
      >
        <div className="privacy-head">
          <h2 id={titleId}>{t('shortcuts.title')}</h2>
          <button
            ref={initialFocusRef}
            type="button"
            className="privacy-close"
            data-shortcuts-close="true"
            onClick={closeShortcuts}
          >
            {t('shortcuts.close')}
          </button>
        </div>
        <p id={descriptionId} className="privacy-intro">
          {t('shortcuts.intro')}
        </p>
        <dl className="shortcuts-list">
          {shortcuts.map((row) => (
            <div key={row.keys} className="shortcuts-row">
              <dt>
                <kbd>{t(row.keys)}</kbd>
              </dt>
              <dd>{t(row.description)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );

  return typeof document === 'undefined' ? content : createPortal(content, document.body);
}
