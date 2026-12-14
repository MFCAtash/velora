/**
 * Builds a display title from catalog name parts (brand, model, trim, generation). Empty parts
 * are dropped, and a part already contained in the accumulated title is skipped so real data
 * like model "911 GT3 RS" + trim "GT3 RS" does not render as "911 GT3 RS GT3 RS".
 */
export function vehicleTitle(parts: (string | null | undefined)[]): string {
  let title = '';
  for (const raw of parts) {
    const part = raw?.trim();
    if (!part) continue;
    if (title.toLowerCase().includes(part.toLowerCase())) continue;
    title = title ? `${title} ${part}` : part;
  }
  return title;
}
