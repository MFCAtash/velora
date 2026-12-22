import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const web = 'src/Clients/web';

test('print stylesheet defines an A4 print system with sheet isolation and paper palette', () => {
  const css = read(`${web}/src/styles.css`);
  for (const marker of [
    '@page {',
    'size: A4;',
    '.print-sheet',
    "data-print-sheet='brochure'",
    "data-print-sheet='inspection'",
    "data-print-sheet='brand-sheet'",
    'data-print-target',
    'data-print-default',
    'body:has(.print-sheet) *',
    '.print-brand-head',
    '.print-brand-foot',
    '.print-watermark',
    'content-visibility: visible !important',
    'print-color-adjust: exact',
    '--paper-success-text:',
    '--paper-danger-text:',
    '.inspection.print-sheet',
    'break-inside: avoid',
  ]) {
    assert.ok(css.includes(marker), `styles.css is missing print marker: ${marker}`);
  }
  assert.ok(css.includes('margin: 14mm 12mm 16mm;'), 'styles.css must define the A4 @page margins');
  assert.ok(
    !css.includes('/* Print output is limited to the brochure sheet itself. */'),
    'the old brochure-only print rule must be gone'
  );
  const printBlocks = css.match(/@media print\s*\{/g) ?? [];
  assert.equal(printBlocks.length, 1, 'expected one consolidated @media print block');
});

test('printable documents use printDocument and branded print chrome', () => {
  const helper = read(`${web}/src/print/printDocument.ts`);
  for (const marker of [
    "'brochure' | 'inspection' | 'brand-sheet'",
    'dataset.printTarget',
    "addEventListener('afterprint'",
    'window.print()',
  ]) {
    assert.ok(helper.includes(marker), `printDocument.ts is missing ${marker}`);
  }

  const brochure = read(`${web}/src/components/BrochureSection.tsx`);
  for (const marker of [
    "printDocument('brochure')",
    'print-sheet',
    'data-print-sheet="brochure"',
    'data-print-default',
    'print-brand-head',
    'print-brand-foot',
    'print-watermark',
    '/logo-mono.svg',
    '/velora-watermark.svg',
    'print.brochureDoc',
  ]) {
    assert.ok(brochure.includes(marker), `BrochureSection.tsx is missing ${marker}`);
  }
  assert.ok(!brochure.includes('window.print()'), 'brochure must print through printDocument');

  const inspection = read(`${web}/src/components/InspectionReport.tsx`);
  for (const marker of [
    "printDocument('inspection')",
    'print-sheet',
    'data-print-sheet="inspection"',
    'print-brand-head',
    'print-brand-foot',
    'print-watermark',
    '/logo-mono.svg',
    '/velora-watermark.svg',
    'inspection.printFooter',
  ]) {
    assert.ok(inspection.includes(marker), `InspectionReport.tsx is missing ${marker}`);
  }
  assert.ok(!inspection.includes('window.print()'), 'inspection must print through printDocument');

  const detail = read(`${web}/src/components/VehicleDetailPage.tsx`);
  assert.ok(detail.includes('shareUrl={shareUrl}'), 'InspectionReport must receive the canonical share URL');

  const playground = read(`${web}/src/components/BrandPlayground.tsx`);
  for (const marker of [
    "printDocument('brand-sheet')",
    'data-brand-print-kit',
    'data-print-sheet="brand-sheet"',
    'data-print-default',
    'brand-print-sheet',
    'brand-print-watermark',
    'brand-print-lockup',
    '/velora-watermark.svg',
    '/logo-mono.svg',
    'styleGuide.brand.printTitle',
  ]) {
    assert.ok(playground.includes(marker), `BrandPlayground.tsx is missing ${marker}`);
  }
});

test('print kit copy exists in both languages and print tests/docs stay wired', () => {
  const messages = read(`${web}/src/i18n/messages.ts`);
  for (const key of [
    'print.brochureDoc',
    'print.brochureFooter',
    'inspection.printFooter',
    'styleGuide.brand.printTitle',
    'styleGuide.brand.printNote',
    'styleGuide.brand.printAction',
    'styleGuide.brand.printHint',
    'styleGuide.brand.printLockupAlt',
    'styleGuide.brand.printDocLabel',
    'styleGuide.brand.printKicker',
    'styleGuide.brand.printHeading',
    'styleGuide.brand.printBody',
    'styleGuide.brand.printSpecPaper',
    'styleGuide.brand.printSpecMargin',
    'styleGuide.brand.printSpecLockup',
    'styleGuide.brand.printSpecLockupValue',
    'styleGuide.brand.printSpecWatermark',
    'styleGuide.brand.printSpecWatermarkValue',
    'styleGuide.brand.printFootNote',
  ]) {
    assert.equal(messages.split(`'${key}':`).length - 1, 2, `${key} must exist in both fa and en`);
  }

  const quality = read(`${web}/quality-tests/print.spec.ts`);
  for (const marker of [
    "emulateMedia({ media: 'print' })",
    'data-print-target',
    'print-watermark',
    '/logo-mono.svg',
    'data-brand-print-kit',
  ]) {
    assert.ok(quality.includes(marker), `quality print spec is missing ${marker}`);
  }
  const qualityConfig = read(`${web}/playwright.quality.config.ts`);
  assert.ok(qualityConfig.includes('print'), 'quality config must include print.spec.ts');

  const brochureE2e = read(`${web}/e2e/brochure.spec.ts`);
  assert.ok(brochureE2e.includes('data-print-target'), 'brochure e2e must assert the print target');
  const themeE2e = read(`${web}/e2e/theme.spec.ts`);
  assert.ok(themeE2e.includes('data-brand-print-kit'), 'theme e2e must exercise the brand print kit');

  const guide = read('docs/brand/usage-guide.md');
  for (const marker of [
    '@page',
    'A4',
    'printDocument',
    'logo-mono.svg',
    'velora-watermark.svg',
    'data-print-target',
    'print.spec.ts',
  ]) {
    assert.ok(guide.includes(marker), `usage-guide.md is missing ${marker}`);
  }
  const frontend = read('docs/engineering/frontend-quality.md');
  assert.ok(frontend.includes('print.spec.ts'), 'frontend-quality.md must mention the print quality spec');

  const printDoc = read('docs/brand/print.md');
  for (const marker of [
    'printDocument',
    '@page',
    'data-print-target',
    'data-print-sheet',
    'logo-mono.svg',
    'velora-watermark.svg',
    'brand-sheet',
    'page.pdf',
  ]) {
    assert.ok(printDoc.includes(marker), `print.md is missing ${marker}`);
  }
});
