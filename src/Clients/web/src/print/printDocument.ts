/**
 * Printable document identifiers. Each matches a `data-print-sheet` marker on a
 * `.print-sheet` element and a `html[data-print-target="..."]` rule in the print
 * stylesheet (see `@media print` in `styles.css`).
 */
export type PrintSheet =
  | 'brochure'
  | 'inspection'
  | 'brand-sheet'
  | 'vehicle-label'
  | 'business-card'
  | 'envelope';

/**
 * Opens the browser print dialog for one printable sheet. The target is marked on
 * `<html>` so the print stylesheet isolates that sheet from the rest of the page,
 * and the marker is cleared when the dialog closes (`afterprint`). Without a marker
 * the sheet carrying `data-print-default` is printed, so a direct Ctrl+P still
 * produces the page's primary document.
 */
export function printDocument(sheet: PrintSheet): void {
  const root = document.documentElement;
  root.dataset.printTarget = sheet;

  const cleanup = (): void => {
    delete root.dataset.printTarget;
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);
  window.print();
}
