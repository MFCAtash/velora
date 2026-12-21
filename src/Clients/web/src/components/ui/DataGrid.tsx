import { useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n/useI18n';

export interface DataGridColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Provide a comparable value to make the column sortable. */
  sortValue?: (row: T) => string | number;
  align?: 'start' | 'end';
  className?: string;
}

interface DataGridProps<T> {
  rows: T[];
  columns: DataGridColumn<T>[];
  rowKey: (row: T) => string;
  /** Accessible table caption (visually hidden when `captionVisible` is false). */
  caption: string;
  captionVisible?: boolean;
  empty?: ReactNode;
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  className?: string;
}

type SortDirection = 'asc' | 'desc';

/**
 * Small generic data grid with optional client-side column sorting and
 * `aria-sort` announcements. It is presentational: filtering, paging and
 * authorization remain with the API that supplies `rows`.
 */
export function DataGrid<T>({
  rows,
  columns,
  rowKey,
  caption,
  captionVisible = false,
  empty,
  initialSort,
  className
}: DataGridProps<T>) {
  const { t, formatNumber } = useI18n();
  const [sort, setSort] = useState<{ key: string; direction: SortDirection } | null>(initialSort ?? null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((item) => item.key === sort.key);
    if (!column?.sortValue) return rows;
    const accessor = column.sortValue;
    const factor = sort.direction === 'asc' ? 1 : -1;
    return [...rows].sort((left, right) => {
      const a = accessor(left);
      const b = accessor(right);
      if (typeof a === 'number' && typeof b === 'number') return (a - b) * factor;
      return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }) * factor;
    });
  }, [rows, columns, sort]);

  function toggleSort(column: DataGridColumn<T>): void {
    if (!column.sortValue) return;
    setSort((current) => {
      if (current?.key !== column.key) return { key: column.key, direction: 'asc' };
      return { key: column.key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
    });
  }

  const classes = ['admin-table', 'data-grid', className].filter(Boolean).join(' ');

  return (
    <div className="admin-table-wrap data-grid-wrap">
      <table className={classes}>
        <caption className={captionVisible ? 'data-grid-caption' : 'data-grid-caption visually-hidden'}>
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sort?.key === column.key;
              const ariaSort = active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : column.sortValue ? 'none' : undefined;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={column.align === 'end' ? 'is-end' : column.className}
                >
                  {column.sortValue ? (
                    <button
                      type="button"
                      className="data-grid-sort"
                      onClick={() => toggleSort(column)}
                      title={t('dataGrid.sortBy', { column: typeof column.header === 'string' ? column.header : column.key })}
                    >
                      <span>{column.header}</span>
                      <span className="data-grid-sort-glyph" aria-hidden="true">
                        {active ? (sort?.direction === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="data-grid-empty">
                {empty ?? '—'}
              </td>
            </tr>
          ) : (
            sorted.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={[column.align === 'end' ? 'is-end' : '', column.className].filter(Boolean).join(' ') || undefined}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {sorted.length > 0 ? (
        <p className="data-grid-status" aria-live="polite">
          {sorted.length === rows.length
            ? null
            : `${formatNumber(sorted.length)} / ${formatNumber(rows.length)}`}
        </p>
      ) : null}
    </div>
  );
}
