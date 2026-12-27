import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { matchesSearchText } from '../../search/searchText';
import { Input } from './Input';

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  /** Extra search terms (for example the route path or an English alias). */
  keywords?: string[];
  group?: string;
  icon?: ReactNode;
  /** The server already matched this item (for example a product suggestion). */
  serverMatched?: boolean;
  run: () => void;
}

export type CommandStatus = 'idle' | 'loading' | 'error';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
  label: string;
  placeholder: string;
  empty: string;
  closeLabel: string;
  groupLabel?: string;
  /** Called on every query edit so the owner can run a debounced server search. */
  onQueryChange?: (query: string) => void;
  /** Async product/content search state; route items stay usable in every state. */
  status?: CommandStatus;
  loadingLabel?: string;
  errorLabel?: string;
  /** Short, non-focusable guidance shown under the empty state. */
  emptyHint?: string;
  /** Called only for an explicit user paste event (never reads the clipboard directly). */
  onPaste?: (text: string) => void;
  /** Optional live region rendered under the search field (for example Smart Paste results). */
  notice?: ReactNode;
}

function matches(item: CommandItem, query: string): boolean {
  if (!query) return true;
  if (item.serverMatched) return true;
  return matchesSearchText(
    [item.label, item.hint ?? '', item.group ?? '', ...(item.keywords ?? [])].join(' '),
    query
  );
}

/**
 * Accessible command palette (Ctrl/Cmd+K). Filtering, keyboard navigation and focus
 * handling live here; the owning page supplies the items and decides what `run` does.
 * It is a navigation shortcut only and never implies server-side permissions.
 */
export function CommandPalette({
  open,
  onClose,
  items,
  label,
  placeholder,
  empty,
  closeLabel,
  groupLabel,
  onQueryChange,
  status = 'idle',
  loadingLabel,
  errorLabel,
  emptyHint,
  onPaste,
  notice
}: CommandPaletteProps) {
  const uid = useId().replace(/:/g, '');
  const listId = `${uid}-list`;
  const inputId = `${uid}-input`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);

  // Reset the search each time the palette opens. Adjusting state during render
  // is the documented alternative to a synchronous setState inside an effect.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setActive(0);
    }
  }

  const filtered = useMemo(() => items.filter((item) => matches(item, query.trim())), [items, query]);
  const activeItem = filtered[Math.min(active, Math.max(0, filtered.length - 1))];
  const optionId = (item: CommandItem | undefined, index: number) =>
    item ? `${uid}-option-${index}` : undefined;
  const loading = status === 'loading' && Boolean(loadingLabel);
  const failed = status === 'error' && Boolean(errorLabel);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'Tab') {
        // Trap focus across every visible control in the dialog: the search input, the
        // close button and any optional notice actions (for example Smart Paste copy/apply).
        const root = dialogRef.current;
        if (!root) return;
        const controls = Array.from(
          root.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreRef.current?.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) return null;

  function runActive(item = activeItem): void {
    if (!item) return;
    onClose();
    item.run();
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (filtered.length === 0 ? 0 : (index + 1) % filtered.length));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (filtered.length === 0 ? 0 : (index - 1 + filtered.length) % filtered.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runActive();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(Math.max(0, filtered.length - 1));
    }
  }

  return (
    <div
      className="command-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="command-search">
          <svg className="command-search-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 4.5 4.5" />
          </svg>
          <Input
            ref={inputRef}
            id={inputId}
            label={label}
            hideLabel
            fieldClassName="command-field"
            className="command-input"
            type="text"
            dir="auto"
            role="combobox"
            aria-label={label}
            aria-expanded={filtered.length > 0}
            aria-controls={filtered.length > 0 ? listId : undefined}
            aria-autocomplete="list"
            aria-busy={loading}
            aria-activedescendant={
              filtered.length > 0 ? optionId(activeItem, Math.min(active, Math.max(0, filtered.length - 1))) : undefined
            }
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              const next = event.target.value;
              setQuery(next);
              setActive(0);
              onQueryChange?.(next);
            }}
            onKeyDown={onInputKeyDown}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text');
              if (text) onPaste?.(text);
            }}
          />
          <button ref={closeRef} type="button" className="command-close link-button" onClick={onClose} aria-label={closeLabel}>
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {notice ? <div className="command-notice">{notice}</div> : null}

        {loading ? (
          <p className="command-status" role="status">{loadingLabel}</p>
        ) : null}
        {failed && filtered.length > 0 ? (
          <p className="command-status is-error" role="status">{errorLabel}</p>
        ) : null}

        {filtered.length === 0 ? (
          loading ? null : (
            <div className="command-empty" role="status">
              <p>{failed ? errorLabel : empty}</p>
              {emptyHint ? <p className="command-empty-hint">{emptyHint}</p> : null}
            </div>
          )
        ) : (
          <ul id={listId} className="command-list" role="listbox" aria-label={label}>
            {filtered.map((item, index) => {
              const selected = item === activeItem;
              return (
                <li
                  key={item.id}
                  id={optionId(item, index)}
                  role="option"
                  aria-selected={selected}
                  className={selected ? 'command-item is-active' : 'command-item'}
                  onMouseMove={() => setActive(index)}
                  onClick={() => runActive(item)}
                >
                  <span className="command-item-icon" aria-hidden="true">{item.icon ?? '›'}</span>
                  <span className="command-item-copy">
                    <strong>{item.label}</strong>
                    {item.hint ? <small>{item.hint}</small> : null}
                  </span>
                  {item.group ? <span className="command-item-group">{item.group ?? groupLabel}</span> : null}
                </li>
              );
            })}
          </ul>
        )}

        <p className="command-foot" aria-hidden="true">
          <kbd>↑</kbd><kbd>↓</kbd> · <kbd>Enter</kbd> · <kbd>Esc</kbd>
        </p>
      </div>
    </div>
  );
}
