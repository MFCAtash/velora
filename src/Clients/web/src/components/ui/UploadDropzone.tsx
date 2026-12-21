import { useId, useRef, useState, type DragEvent } from 'react';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';

interface UploadDropzoneProps {
  file: File | null;
  onFile: (file: File | null) => void;
  /** Comma-separated accept list, same syntax as `<input accept>`. */
  accept?: string;
  maxBytes?: number;
  disabled?: boolean;
  label?: string;
  className?: string;
}

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

function matchesAccept(file: File, accept: string): boolean {
  const rules = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Keyboard- and pointer-accessible file dropzone. It validates type and size
 * before handing the file to the caller; the caller still owns the upload.
 */
export function UploadDropzone({
  file,
  onFile,
  accept = 'application/pdf,image/jpeg,image/png',
  maxBytes = DEFAULT_MAX_BYTES,
  disabled = false,
  label,
  className
}: UploadDropzoneProps) {
  const { t } = useI18n();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);

  function choose(next: File | null): void {
    if (!next) {
      setErrorKey(null);
      onFile(null);
      return;
    }
    if (!matchesAccept(next, accept)) {
      setErrorKey('upload.invalidType');
      return;
    }
    if (next.size > maxBytes) {
      setErrorKey('upload.tooLarge');
      return;
    }
    setErrorKey(null);
    onFile(next);
  }

  function onDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    choose(event.dataTransfer.files?.[0] ?? null);
  }

  const classes = [
    'upload-dropzone',
    dragging ? 'is-dragging' : '',
    file ? 'has-file' : '',
    disabled ? 'is-disabled' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="upload-field">
      <div
        className={classes}
        onDragEnter={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          className="upload-input visually-hidden"
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={(event) => {
            choose(event.target.files?.[0] ?? null);
            // Allow choosing the same file again after removing it.
            event.target.value = '';
          }}
        />
        <label className="upload-target" htmlFor={inputId}>
          <span className="upload-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 16V5m0 0-4 4m4-4 4 4" />
              <path d="M4 16.5v1.2A1.8 1.8 0 0 0 5.8 19.5h12.4a1.8 1.8 0 0 0 1.8-1.8v-1.2" />
            </svg>
          </span>
          <span className="upload-copy">
            <strong>{file ? file.name : t('upload.prompt')}</strong>
            <span className="upload-hint">
              {file ? `${t('upload.selected')} · ${formatSize(file.size)}` : t('upload.hint')}
            </span>
          </span>
          <span className="upload-browse" aria-hidden="true">{t('upload.browse')}</span>
        </label>
        {file ? (
          <button
            type="button"
            className="upload-remove link-button"
            onClick={() => {
              choose(null);
              inputRef.current?.focus();
            }}
          >
            {t('upload.remove')}
          </button>
        ) : null}
      </div>
      {errorKey ? (
        <p className="upload-error" role="alert">{t(errorKey)}</p>
      ) : null}
      {label ? <p className="pref-hint">{label}</p> : null}
    </div>
  );
}
