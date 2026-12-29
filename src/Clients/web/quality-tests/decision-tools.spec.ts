import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { DecisionVehicleFacts } from '../src/decision/facts';
import {
  parseTrimParam,
  parseWeightsParam,
  serializeTrimParam,
  serializeWeightsParam
} from '../src/decision/urlState';
import {
  buildScatter,
  computeHeadToHead,
  computeReverseBudget,
  DEFAULT_DECISION_WEIGHTS,
  EMPTY_TRIM_CONSTRAINTS,
  evaluateTrimConstraints,
  explainTrust,
  fuelCategory
} from '../src/decision/compareDecision';
// urlState imports DEFAULT_DECISION_WEIGHTS/EMPTY_TRIM_CONSTRAINTS from compareDecision above.
import { computeTco, DEFAULT_TCO_ASSUMPTIONS } from '../src/decision/tco';
import { applyFixedTheme, BASE_URL, waitForStablePage } from './support';

/**
 * F6A decision tools quality coverage against MSW fixtures and the pure engines:
 * - the three `decision.*` flags stay off by default and gate every tool;
 * - TCO is reproducible from the reference price and editable assumptions and reports
 *   missing price/energy honestly instead of inventing totals;
 * - the weighted comparison explains coverage, reports ties and updates from keyboard;
 * - scatter, trim finder and reverse budget expose reasons and a table fallback;
 * - the evidence passport explains its badge and never claims unrecorded verification.
 */

const M5 = 'bmw-m5-g90-2026';
const M4 = 'bmw-m4-competition-2026';

function baseFacts(overrides: Partial<DecisionVehicleFacts> = {}): DecisionVehicleFacts {
  return {
    id: 'v1',
    label: 'Test One',
    price: 50_000,
    currency: 'USD',
    powerHp: 300,
    acceleration: 6,
    weightKg: 1_500,
    lengthMm: 4_600,
    seats: 5,
    consumption: 7,
    fuelType: 'Petrol',
    verified: false,
    sourceName: null,
    sourceUrl: null,
    verifiedMedia: 0,
    totalMedia: 0,
    ...overrides
  };
}

test.describe('F6A decision engines (pure)', () => {
  test('TCO mirrors the backend formula and reports missing price and energy', () => {
    const m5 = baseFacts({
      id: M5,
      price: 123_300,
      powerHp: 717,
      consumption: null,
      fuelType: 'Plug-in Hybrid',
      seats: 5
    });
    const result = computeTco(m5, DEFAULT_TCO_ASSUMPTIONS, new Date('2026-12-29T00:00:00.000Z'));
    expect(result.total).toBe(80_963);
    expect(result.annual).toBe(16_192.6);
    expect(result.perKm).toBe(1.08);
    expect(result.low).toBe(69_866);
    expect(result.high).toBe(92_060);
    expect(result.missing).toEqual(['energy']);
    expect(result.energyKind).toBe('unknown');
    expect(result.breakdown.find((item) => item.key === 'depreciation')?.amount).toBe(67_815);
    expect(result.breakdown.find((item) => item.key === 'energy')?.amount).toBeNull();
    expect(result.basis).toBe('catalog-reference-price-and-caller-assumptions');

    const noPrice = computeTco(baseFacts({ price: null, consumption: null }));
    expect(noPrice.total).toBeNull();
    expect(noPrice.low).toBeNull();
    expect(noPrice.high).toBeNull();
    expect(noPrice.missing).toEqual(['price', 'energy']);
    expect(noPrice.breakdown.find((item) => item.key === 'depreciation')?.amount).toBeNull();
    expect(noPrice.breakdown.find((item) => item.key === 'maintenance')?.amount).toBe(4_500);

    const electric = computeTco(
      baseFacts({ price: 50_000, fuelType: 'Electric', consumption: 18 })
    );
    expect(electric.energyKind).toBe('electric');
    expect(electric.breakdown.find((item) => item.key === 'energy')?.amount).toBe(4_725);
    expect(electric.total).toBe(40_975);
    expect(electric.missing).toEqual([]);
  });

  test('weighted comparison handles coverage, lower-is-better, ties and winners', () => {
    const cheap = baseFacts({ id: 'cheap', price: 30_000, powerHp: 200, seats: 4 });
    const dear = baseFacts({ id: 'dear', price: 60_000, powerHp: 400, seats: 5 });
    const result = computeHeadToHead([cheap, dear], DEFAULT_DECISION_WEIGHTS);
    expect(result.tie).toBe(false);
    expect(result.winnerId).toBe('dear');
    const cheapScore = result.scores.find((item) => item.id === 'cheap');
    const dearScore = result.scores.find((item) => item.id === 'dear');
    expect(cheapScore?.criteria.value).toBe(100);
    expect(dearScore?.criteria.value).toBe(0);
    expect(cheapScore?.criteria.performance).toBe(0);
    expect(dearScore?.criteria.performance).toBe(100);
    expect(cheapScore?.coverage).toBe(1);
    expect(cheapScore?.score).toBe(46.4);
    expect(dearScore?.score).toBe(53.6);

    const equal = computeHeadToHead([baseFacts({ id: 'a' }), baseFacts({ id: 'b' })]);
    expect(equal.tie).toBe(true);
    expect(equal.winnerId).toBeNull();
    expect(equal.scores.map((item) => item.score)).toEqual([50, 50]);

    // Only the trust criterion has data (weight 2 of 14 = 14.3% coverage < 40%).
    const sparse = computeHeadToHead(
      [
        baseFacts({ id: 'a', price: null, powerHp: null, seats: null, consumption: null }),
        baseFacts({ id: 'b', price: null, powerHp: null, seats: null, consumption: null })
      ],
      DEFAULT_DECISION_WEIGHTS
    );
    expect(sparse.scores.map((item) => item.score)).toEqual([null, null]);
    expect(sparse.scores[0]?.coverage).toBe(0.143);
    expect(sparse.winnerId).toBeNull();
    expect(sparse.tie).toBe(false);

    // Zero weights are excluded from coverage.
    const zeroed = computeHeadToHead([cheap, dear], {
      performance: 0,
      value: 0,
      efficiency: 0,
      practicality: 0,
      trust: 0
    });
    expect(zeroed.scores.map((item) => item.score)).toEqual([null, null]);
    expect(zeroed.scores[0]?.coverage).toBe(0);
  });

  test('scatter, trim finder and reverse budget report exact reasons', () => {
    const plotted = baseFacts({ id: 'a', label: 'A', price: 30_000, powerHp: 200 });
    const noPower = baseFacts({ id: 'b', label: 'B', price: 40_000, powerHp: null });
    const noPrice = baseFacts({ id: 'c', label: 'C', price: null, powerHp: 300 });
    const scatter = buildScatter([plotted, noPower, noPrice]);
    expect(scatter.points.map((point) => point.id)).toEqual(['a']);
    expect(scatter.missingIds).toEqual(['b', 'c']);
    expect(scatter.minPrice).toBe(30_000);
    expect(scatter.maxPrice).toBe(30_000);
    expect(scatter.minPower).toBe(200);
    expect(scatter.maxPower).toBe(200);

    const hybrid = baseFacts({ id: 'h', label: 'Hybrid', fuelType: 'Plug-in Hybrid', price: 45_000, seats: 4 });
    const petrol = baseFacts({ id: 'p', label: 'Petrol', fuelType: 'Petrol', price: 35_000, seats: 5, powerHp: 250 });
    const unknown = baseFacts({ id: 'u', label: 'Unknown', fuelType: '', price: null });
    expect(fuelCategory('BEV')).toBe('electric');
    expect(fuelCategory('Diesel')).toBe('diesel');
    expect(fuelCategory('Hydrogen')).toBe('hydrogen');
    expect(fuelCategory('')).toBe('unknown');

    const unevaluated = evaluateTrimConstraints([hybrid, petrol], EMPTY_TRIM_CONSTRAINTS);
    expect(unevaluated.evaluated).toBe(false);
    expect(unevaluated.matches).toEqual([]);

    const filtered = evaluateTrimConstraints([hybrid, petrol, unknown], {
      maxPrice: 40_000,
      minSeats: 5,
      minPowerHp: 200,
      maxLengthMm: 4_700,
      fuel: 'petrol'
    });
    expect(filtered.matches.map((item) => item.id)).toEqual(['p']);
    const hybridRejected = filtered.rejected.find((item) => item.id === 'h');
    expect(hybridRejected?.failures.map((failure) => failure.constraint)).toEqual(['maxPrice', 'minSeats', 'fuel']);
    const unknownRejected = filtered.rejected.find((item) => item.id === 'u');
    expect(unknownRejected?.failures.map((failure) => failure.constraint)).toEqual(['maxPrice', 'fuel']);

    const budget = computeReverseBudget({ monthlyPayment: 500, downPayment: 0, annualRatePct: 6, months: 60 });
    expect(budget.maxPrice).toBe(25_862.78);
    expect(budget.low).toBe(24_659.22);
    expect(budget.high).toBe(27_149.53);
    expect(budget.low!).toBeLessThan(budget.maxPrice!);
    expect(budget.high!).toBeGreaterThan(budget.maxPrice!);

    const withDown = computeReverseBudget({ monthlyPayment: 500, downPayment: 5_000, annualRatePct: 6, months: 60 });
    expect(withDown.maxPrice).toBe(30_862.78);

    for (const invalid of [
      { monthlyPayment: 0, downPayment: 0, annualRatePct: 6, months: 60 },
      { monthlyPayment: 500, downPayment: 0, annualRatePct: 61, months: 60 },
      { monthlyPayment: 500, downPayment: 0, annualRatePct: 6, months: 0 },
      { monthlyPayment: 500, downPayment: 0, annualRatePct: 6, months: 121 }
    ]) {
      const result = computeReverseBudget(invalid);
      expect(result.maxPrice).toBeNull();
      expect(result.low).toBeNull();
      expect(result.high).toBeNull();
    }
  });

  test('evidence passport explains trust levels and missing items', () => {
    const fullyVerified = explainTrust(
      baseFacts({ verified: true, sourceName: 'Official', verifiedMedia: 2, totalMedia: 2 })
    );
    expect(fullyVerified.level).toBe('verified');
    expect(fullyVerified.score).toBe(100);
    expect(fullyVerified.criteria.map((item) => item.status)).toEqual(['pass', 'pass', 'pass']);

    const partial = explainTrust(
      baseFacts({ verified: true, sourceName: null, verifiedMedia: 1, totalMedia: 2 })
    );
    expect(partial.level).toBe('partial');
    expect(partial.score).toBe(63);
    expect(partial.criteria.map((item) => item.status)).toEqual(['pass', 'unknown', 'unknown']);

    const unverified = explainTrust(
      baseFacts({ verified: false, sourceName: 'Catalog', verifiedMedia: 0, totalMedia: 8 })
    );
    expect(unverified.level).toBe('unverified');
    expect(unverified.score).toBe(25);
    expect(unverified.criteria.map((item) => item.status)).toEqual(['fail', 'pass', 'fail']);
  });
});

test.describe('F6A decision tools in the UI', () => {
  test('all decision tools stay hidden while their public flags are off', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(`/en/vehicles/${M5}`);
    await waitForStablePage(page);
    await expect(page.locator('.decision-tco')).toHaveCount(0);
    await expect(page.locator('.decision-evidence')).toHaveCount(0);

    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);
    await expect(page.locator('.decision-compare')).toHaveCount(0);
  });

  test('vehicle detail shows TCO explorer and evidence passport when enabled, accessible in both locales', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.tco', value: '1', url: 'http://127.0.0.1:5175' },
      { name: 'velora_mock_flag_decision.evidence', value: '1', url: 'http://127.0.0.1:5175' }
    ]);

    await page.goto(`/en/vehicles/${M5}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Total cost of ownership explorer' })).toBeVisible();
    await expect(page.locator('.decision-tco-total strong')).toHaveText('80,963 USD');
    await expect(page.locator('.decision-tco .decision-warning')).toContainText(
      'Energy consumption is not recorded'
    );
    const breakdownRows = page.locator('.decision-tco table tbody tr');
    await expect(breakdownRows).toHaveCount(5);
    await expect(breakdownRows.nth(0)).toContainText('67,815 USD');
    await expect(breakdownRows.nth(1)).toContainText('Unknown');

    // Editing assumptions recomputes the total; reset restores the documented defaults.
    await page.locator('#decision-tco-years').fill('10');
    await expect(page.locator('.decision-tco-total strong')).toHaveText('94,111 USD');
    await expect(page.locator('.decision-tco .decision-metrics')).toContainText('9,411.1 USD');
    await page.getByRole('button', { name: 'Reset to default assumptions' }).click();
    await expect(page.locator('.decision-tco-total strong')).toHaveText('80,963 USD');

    await expect(page.getByRole('heading', { name: 'Evidence passport' })).toBeVisible();
    await expect(page.locator('.decision-badge')).toHaveText('Unverified');
    await expect(page.locator('.decision-badge')).toHaveAttribute('data-level', 'unverified');
    await expect(page.locator('.decision-evidence-score')).toContainText('Trust score 25 out of 100');
    const why = page.locator('.decision-why');
    await expect(why).not.toHaveAttribute('open', '');
    await why.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(why).toHaveAttribute('open', '');
    const criteriaRows = why.locator('tbody tr');
    await expect(criteriaRows).toHaveCount(3);
    await expect(criteriaRows.nth(0)).toContainText('Not met');
    await expect(criteriaRows.nth(1)).toContainText('Met');
    await expect(criteriaRows.nth(1)).toContainText('VELOXIA_30_Car_Catalog_FA_Complete_Unified.txt');
    await expect(criteriaRows.nth(2)).toContainText('None of the 8 media items are verified.');
    await expect(page.locator('.decision-missing-list')).toContainText('Verification status');
    await expect(page.locator('.decision-missing-list')).toContainText('Media verification');

    const enAxe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      enAxe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);

    await page.goto(`/vehicles/${M5}`);
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#decision-tco-title')).toContainText(
      '\u06a9\u0627\u0648\u0634\u06af\u0631 \u0647\u0632\u06cc\u0646\u0647\u0654 \u0645\u0627\u0644\u06a9\u06cc\u062a'
    );
    await expect(page.locator('#decision-evidence-title')).toContainText(
      '\u06af\u0630\u0631\u0646\u0627\u0645\u0647\u0654 \u0634\u0648\u0627\u0647\u062f'
    );
    await expect(page.locator('.decision-tco-total strong')).toContainText('USD');
    await expect(page.locator('.decision-badge')).toHaveText(
      '\u062a\u0623\u06cc\u06cc\u062f\u0646\u0634\u062f\u0647'
    );

    const faAxe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      faAxe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('compare decision panel scores, ties, scatter, trim finder and reverse budget work from keyboard', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.compare', value: '1', url: 'http://127.0.0.1:5175' }
    ]);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Comparison decision assistant' })).toBeVisible();
    const decisionCard = page.locator('.decision-card');
    await expect(decisionCard).toContainText('Suggested by your weights: BMW M5');
    const scoreRows = page.locator('.decision-score-table tbody tr');
    await expect(scoreRows).toHaveCount(2);
    await expect(scoreRows.nth(0)).toContainText('BMW M5');
    await expect(scoreRows.nth(0)).toContainText('Score 54.5 out of 100');
    await expect(scoreRows.nth(0)).toContainText('79%');
    await expect(scoreRows.nth(1)).toContainText('BMW M4 Competition');
    await expect(scoreRows.nth(1)).toContainText('Score 45.5 out of 100');
    await expect(page.getByRole('img', { name: 'Scatter chart of reference price against power' })).toBeVisible();
    const scatterRows = page.locator('.decision-scatter tbody tr');
    await expect(scatterRows).toHaveCount(2);
    await expect(scatterRows.nth(0)).toContainText('Plotted');
    await expect(page.getByRole('img', { name: 'QR code for the comparison decision card' })).toBeVisible();

    // Keyboard changes weights: performance to max, value to min -> M5 wins.
    const performance = page.locator('#decision-weight-performance');
    await performance.focus();
    await page.keyboard.press('End');
    await expect(performance).toHaveValue('5');
    const value = page.locator('#decision-weight-value');
    await value.focus();
    await page.keyboard.press('Home');
    await expect(value).toHaveValue('0');
    await expect(decisionCard).toContainText('Suggested by your weights: BMW M5');
    await expect(scoreRows.nth(0)).toContainText('Score 88.9 out of 100');
    await expect(scoreRows.nth(1)).toContainText('Score 11.1 out of 100');

    await page.getByRole('button', { name: 'Reset weights' }).click();
    await expect(decisionCard).toContainText('Suggested by your weights: BMW M5');
    await expect(scoreRows.nth(0)).toContainText('Score 54.5 out of 100');

    // Performance 4 + value 4 with practicality/trust 0 produces an explicit tie.
    await page.locator('#decision-weight-performance').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#decision-weight-performance')).toHaveValue('4');
    await page.locator('#decision-weight-practicality').focus();
    await page.keyboard.press('Home');
    await page.locator('#decision-weight-trust').focus();
    await page.keyboard.press('Home');
    await expect(decisionCard).toContainText('the result is tied between');
    await expect(decisionCard).toContainText('BMW M5');
    await expect(decisionCard).toContainText('BMW M4 Competition');

    // Trim finder: price cap rejects M5; adding a 5-seat minimum rejects M4 with a reason.
    const trim = page.locator('.decision-trim');
    await expect(trim).toContainText('No constraints yet');
    await page.locator('#decision-trim-max-price').fill('100000');
    await expect(trim.locator('h4').nth(0)).toContainText('Matching vehicles (1)');
    await expect(trim.locator('.decision-result-list').first()).toContainText('BMW M4 Competition');
    await expect(trim).toContainText('Reference price 123,300 exceeds the cap 100,000.');
    await page.locator('#decision-trim-min-seats').fill('5');
    await expect(trim.locator('h4').nth(0)).toContainText('Matching vehicles (0)');
    await expect(trim).toContainText('Seats 4 is below the minimum 5.');
    await page.getByRole('button', { name: 'Clear constraints' }).click();
    await expect(trim).toContainText('No constraints yet');

    // Reverse budget: default ceiling + rate sensitivity band, then an honest invalid state.
    const budget = page.locator('.decision-budget');
    await expect(budget).toContainText('25,862.78');
    await expect(budget).toContainText('From 24,659.22 to 27,149.53');
    await page.locator('#decision-budget-monthly').fill('0');
    await expect(budget.locator('.decision-warning')).toContainText('A monthly payment above zero');
    await page.locator('#decision-budget-monthly').fill('500');
    await expect(budget).toContainText('25,862.78');

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('shared decision URL restores weights and trim constraints, and resets remove them', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.compare', value: '1', url: BASE_URL }
    ]);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);
    await expect(page.locator('.decision-score-table tbody tr').nth(0)).toContainText(
      'Score 54.5 out of 100'
    );
    expect(new URL(page.url()).searchParams.get('dw')).toBeNull();
    expect(new URL(page.url()).searchParams.get('dt')).toBeNull();

    await page.locator('#decision-weight-performance').focus();
    await page.keyboard.press('End');
    await page.locator('#decision-weight-value').focus();
    await page.keyboard.press('Home');
    await expect.poll(() => new URL(page.url()).searchParams.get('dw')).toBe('5,0,3,2,2');
    await expect(page.locator('.decision-score-table tbody tr').nth(0)).toContainText(
      'Score 88.9 out of 100'
    );

    await page.locator('#decision-trim-max-price').fill('100000');
    await expect.poll(() => new URL(page.url()).searchParams.get('dt')).toBe('maxPrice:100000');
    const trim = page.locator('.decision-trim');
    await expect(trim.locator('h4').nth(0)).toContainText('Matching vehicles (1)');

    // Reloading the shared URL reproduces the same decision view from query params.
    const sharedUrl = page.url();
    await page.goto(sharedUrl);
    await waitForStablePage(page);
    await expect(page.locator('#decision-weight-performance')).toHaveValue('5');
    await expect(page.locator('#decision-weight-value')).toHaveValue('0');
    await expect(page.locator('.decision-score-table tbody tr').nth(0)).toContainText(
      'Score 88.9 out of 100'
    );
    await expect(page.locator('#decision-trim-max-price')).toHaveValue('100000');
    await expect(trim.locator('h4').nth(0)).toContainText('Matching vehicles (1)');

    await page.getByRole('button', { name: 'Reset weights' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('dw')).toBeNull();
    await expect(page.locator('.decision-score-table tbody tr').nth(0)).toContainText(
      'Score 54.5 out of 100'
    );
    await page.getByRole('button', { name: 'Clear constraints' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('dt')).toBeNull();
    await expect(trim).toContainText('No constraints yet');

    // Malformed values fall back or clamp without crashing the page.
    await page.goto(`/en/compare?ids=${M5},${M4}&dw=9,oops,3,2,2&dt=maxPrice:abc,minSeats:5`);
    await waitForStablePage(page);
    await expect(page.locator('#decision-weight-performance')).toHaveValue('5');
    await expect(page.locator('#decision-weight-value')).toHaveValue('4');
    await expect(page.locator('#decision-trim-max-price')).toHaveValue('');
    await expect(page.locator('#decision-trim-min-seats')).toHaveValue('5');
    await expect(page.locator('.decision-trim h3')).toBeVisible();
  });

  test('failed decision requests show an honest unavailable state and recover on retry', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.tco', value: '1', url: BASE_URL },
      { name: 'velora_mock_flag_decision.evidence', value: '1', url: BASE_URL },
      { name: 'velora_mock_flag_decision.compare', value: '1', url: BASE_URL },
      { name: 'velora_mock_fail', value: 'decision', url: BASE_URL }
    ]);

    await page.goto(`/en/vehicles/${M5}`);
    await waitForStablePage(page);
    await expect(page.locator('.decision-tco .decision-warning')).toContainText(
      'The decision result is unavailable from the server'
    );
    await expect(page.locator('.decision-evidence .decision-warning')).toContainText(
      'The decision result is unavailable from the server'
    );
    await expect(page.locator('.decision-tco-total')).toHaveCount(0);

    await context.clearCookies({ name: 'velora_mock_fail' });
    await page.locator('.decision-tco .decision-warning button').click();
    await expect(page.locator('.decision-tco-total strong')).toHaveText('80,963 USD');
    await page.locator('.decision-evidence .decision-warning button').click();
    await expect(page.locator('.decision-badge')).toHaveText('Unverified');

    await context.addCookies([{ name: 'velora_mock_fail', value: 'decision', url: BASE_URL }]);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);
    await expect(page.locator('.decision-compare-state .decision-warning')).toContainText(
      'The decision result is unavailable from the server'
    );
    await expect(page.locator('.decision-trim .decision-warning')).toContainText(
      'The decision result is unavailable from the server'
    );
    await expect(page.locator('.decision-budget .decision-warning')).toContainText(
      'The decision result is unavailable from the server'
    );
    await context.clearCookies({ name: 'velora_mock_fail' });
    await page.locator('.decision-compare-state .decision-warning button').click();
    await expect(page.locator('.decision-score-table tbody tr').nth(0)).toContainText(
      'Score 54.5 out of 100'
    );
  });
});

test.describe('F6A decision URL state (pure)', () => {
  test('weights and trim query params serialize, sanitize and round-trip', () => {
    expect(serializeWeightsParam({ ...DEFAULT_DECISION_WEIGHTS })).toBeNull();
    expect(parseWeightsParam('3,4,3,2,2')).toEqual(DEFAULT_DECISION_WEIGHTS);
    const custom = { performance: 5, value: 0, efficiency: 3, practicality: 2, trust: 2 };
    expect(serializeWeightsParam(custom)).toBe('5,0,3,2,2');
    expect(parseWeightsParam('5,0,3,2,2')).toEqual(custom);
    expect(parseWeightsParam('9,oops,3,2,2')).toEqual({
      performance: 5,
      value: 4,
      efficiency: 3,
      practicality: 2,
      trust: 2
    });
    expect(parseWeightsParam('1,2')).toBeNull();
    expect(parseWeightsParam('nope,nope,nope,nope,nope')).toBeNull();
    expect(parseWeightsParam('nope,1,2,3,4')).toEqual({
      performance: 3,
      value: 1,
      efficiency: 2,
      practicality: 3,
      trust: 4
    });
    expect(parseWeightsParam(null)).toBeNull();

    expect(serializeTrimParam({ ...EMPTY_TRIM_CONSTRAINTS })).toBeNull();
    expect(serializeTrimParam({ ...EMPTY_TRIM_CONSTRAINTS, fuel: 'any' })).toBeNull();
    const constraints = {
      maxPrice: 100_000,
      minSeats: 5,
      minPowerHp: 300,
      maxLengthMm: 4_900,
      fuel: 'petrol' as const
    };
    const serialized = serializeTrimParam(constraints);
    expect(serialized).toBe('maxPrice:100000,minSeats:5,minPowerHp:300,maxLengthMm:4900,fuel:petrol');
    expect(parseTrimParam(serialized)).toEqual(constraints);
    expect(parseTrimParam('maxPrice:abc,minSeats:5,fuel:unknown,mystery:1')).toEqual({
      ...EMPTY_TRIM_CONSTRAINTS,
      minSeats: 5
    });
    expect(parseTrimParam('maxPrice:abc')).toBeNull();
    expect(parseTrimParam('')).toBeNull();
  });
});

interface DecisionApiResult {
  status: number;
  cacheControl: string | null;
  body: Record<string, unknown> | null;
}

async function decisionApi(
  page: Page,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown
): Promise<DecisionApiResult> {
  return page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(path, {
        method,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await response.text();
      let parsed: Record<string, unknown> | null = null;
      if (text) {
        try {
          parsed = JSON.parse(text) as Record<string, unknown>;
        } catch {
          parsed = null;
        }
      }
      return {
        status: response.status,
        cacheControl: response.headers.get('cache-control'),
        body: parsed
      };
    },
    { method, path, body }
  );
}

test.describe('F6A decision API contract (MSW mirrors backend)', () => {
  test('all decision endpoints fail closed with 404 while flags are off', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/');
    await waitForStablePage(page);

    const cases: { method: 'GET' | 'POST'; path: string; body?: unknown }[] = [
      { method: 'POST', path: '/api/v1/catalog/tco/estimate', body: { vehicleId: M5 } },
      // Flag gate runs before validation: a malformed body still returns feature_disabled.
      { method: 'POST', path: '/api/v1/catalog/tco/estimate', body: { vehicleId: '' } },
      { method: 'POST', path: '/api/v1/catalog/compare/summary', body: { vehicleIds: [M5, M4] } },
      {
        method: 'POST',
        path: '/api/v1/catalog/compare/trim-finder',
        body: { vehicleIds: [M5, M4], constraints: {} }
      },
      {
        method: 'POST',
        path: '/api/v1/catalog/compare/reverse-budget',
        body: { monthlyPayment: 500 }
      },
      { method: 'GET', path: `/api/v1/catalog/vehicles/${M5}/trust-signals` },
      { method: 'GET', path: `/api/v1/catalog/vehicles/${M5}/passport` }
    ];
    for (const item of cases) {
      const result = await decisionApi(page, item.method, item.path, item.body);
      expect(result.status, `${item.method} ${item.path}`).toBe(404);
      expect(result.cacheControl).toBe('no-store');
      expect(result.body?.code).toBe('decision.feature_disabled');
    }
  });

  test('TCO and evidence endpoints return server DTOs, cache headers and validation errors', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.tco', value: '1', url: BASE_URL },
      { name: 'velora_mock_flag_decision.evidence', value: '1', url: BASE_URL }
    ]);
    await page.goto('/en/');
    await waitForStablePage(page);

    const tco = await decisionApi(page, 'POST', '/api/v1/catalog/tco/estimate', { vehicleId: M5 });
    expect(tco.status).toBe(200);
    expect(tco.cacheControl).toBe('public, max-age=30');
    expect(tco.body?.vehicleId).toBe(M5);
    expect(tco.body?.total).toBe(80_963);
    expect(tco.body?.missing).toEqual(['energy']);
    expect(tco.body?.energyKind).toBe('unknown');
    expect(tco.body?.basis).toBe('catalog-reference-price-and-caller-assumptions');
    expect(typeof tco.body?.asOf).toBe('string');
    const assumptions = tco.body?.assumptions as { key: string; value: number; source: string }[];
    expect(assumptions.find((entry) => entry.key === 'years')?.value).toBe(5);
    expect(assumptions.find((entry) => entry.key === 'annualKm')?.source).toBe('platform-default');

    const tenYears = await decisionApi(page, 'POST', '/api/v1/catalog/tco/estimate', {
      vehicleId: M5,
      assumptions: { years: 10 }
    });
    expect(tenYears.status).toBe(200);
    expect(tenYears.body?.total).toBe(94_111);
    const tenYearAssumptions = tenYears.body?.assumptions as { key: string; value: number }[];
    expect(tenYearAssumptions.find((entry) => entry.key === 'years')?.value).toBe(10);

    const missingId = await decisionApi(page, 'POST', '/api/v1/catalog/tco/estimate', {});
    expect(missingId.status).toBe(400);
    expect(missingId.body?.code).toBe('decision.vehicle_id.required');
    expect(missingId.cacheControl).toBe('no-store');

    const unknownVehicle = await decisionApi(page, 'POST', '/api/v1/catalog/tco/estimate', {
      vehicleId: 'does-not-exist'
    });
    expect(unknownVehicle.status).toBe(404);
    expect(unknownVehicle.body?.code).toBe('vehicle.not_found');
    expect(unknownVehicle.cacheControl).toBe('no-store');

    const trust = await decisionApi(page, 'GET', `/api/v1/catalog/vehicles/${M5}/trust-signals`);
    expect(trust.status).toBe(200);
    expect(trust.cacheControl).toBe('public, max-age=30');
    expect(trust.body?.level).toBe('unverified');
    expect(trust.body?.score).toBe(25);
    expect(trust.body?.verifiedMedia).toBe(0);
    expect(trust.body?.totalMedia).toBe(8);
    const criteria = trust.body?.criteria as { key: string; status: string; weight: number }[];
    expect(criteria.map((item) => item.status)).toEqual(['fail', 'pass', 'fail']);

    const passport = await decisionApi(page, 'GET', `/api/v1/catalog/vehicles/${M5}/passport`);
    expect(passport.status).toBe(200);
    expect(passport.body?.vehicleId).toBe(M5);
    expect(passport.body?.basis).toBe('catalog-provenance-and-media');
    expect((passport.body?.missing as string[]).sort()).toEqual(['media_verification', 'verification']);
    const nestedTrust = passport.body?.trust as { score: number; level: string };
    expect(nestedTrust.score).toBe(25);
    expect(nestedTrust.level).toBe('unverified');

    const missingTrust = await decisionApi(
      page,
      'GET',
      '/api/v1/catalog/vehicles/does-not-exist/trust-signals'
    );
    expect(missingTrust.status).toBe(404);
    expect(missingTrust.body?.code).toBe('vehicle.not_found');
  });

  test('compare, trim finder and reverse budget enforce counts, duplicates and input ranges', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.compare', value: '1', url: BASE_URL }
    ]);
    await page.goto('/en/');
    await waitForStablePage(page);

    const tooFew = await decisionApi(page, 'POST', '/api/v1/catalog/compare/summary', {
      vehicleIds: [M5]
    });
    expect(tooFew.status).toBe(400);
    expect(tooFew.body?.code).toBe('decision.vehicles.count');
    expect(tooFew.cacheControl).toBe('no-store');

    const duplicate = await decisionApi(page, 'POST', '/api/v1/catalog/compare/summary', {
      vehicleIds: [M5, M5]
    });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body?.code).toBe('decision.vehicles.duplicate');

    const unknownVehicle = await decisionApi(page, 'POST', '/api/v1/catalog/compare/summary', {
      vehicleIds: [M5, 'does-not-exist']
    });
    expect(unknownVehicle.status).toBe(404);
    expect(unknownVehicle.body?.code).toBe('vehicle.not_found');

    const summary = await decisionApi(page, 'POST', '/api/v1/catalog/compare/summary', {
      vehicleIds: [M5, M4]
    });
    expect(summary.status).toBe(200);
    expect(summary.cacheControl).toBe('public, max-age=30');
    expect(summary.body?.basis).toBe('catalog-reference-data-and-caller-weights');
    const headToHead = summary.body?.headToHead as {
      winnerId: string | null;
      tie: boolean;
      scores: { id: string; score: number; coverage: number; criteria: Record<string, number | null> }[];
    };
    expect(headToHead.winnerId).toBe(M5);
    expect(headToHead.tie).toBe(false);
    expect(headToHead.scores.map((item) => item.id)).toEqual([M5, M4]);
    expect(headToHead.scores[0]?.score).toBe(54.5);
    expect(headToHead.scores[1]?.score).toBe(45.5);
    expect(headToHead.scores[0]?.coverage).toBe(0.786);
    expect(Object.keys(headToHead.scores[0]?.criteria ?? {}).sort()).toEqual([
      'efficiency',
      'performance',
      'practicality',
      'trust',
      'value'
    ]);
    const scatter = summary.body?.scatter as {
      points: { id: string }[];
      missingIds: string[];
      minPrice: number;
      maxPrice: number;
    };
    expect(scatter.points.map((point) => point.id)).toEqual([M5, M4]);
    expect(scatter.missingIds).toEqual([]);
    expect(scatter.maxPrice).toBeGreaterThan(scatter.minPrice);

    const weighted = await decisionApi(page, 'POST', '/api/v1/catalog/compare/summary', {
      vehicleIds: [M5, M4],
      weights: { performance: 5, value: 0, efficiency: 3, practicality: 2, trust: 2 }
    });
    const weightedScores = (weighted.body?.headToHead as { scores: { score: number }[] }).scores;
    expect(weightedScores.map((item) => item.score)).toEqual([88.9, 11.1]);

    const noConstraints = await decisionApi(page, 'POST', '/api/v1/catalog/compare/trim-finder', {
      vehicleIds: [M5, M4]
    });
    expect(noConstraints.status).toBe(400);
    expect(noConstraints.body?.code).toBe('decision.trim_finder.constraints');

    const trim = await decisionApi(page, 'POST', '/api/v1/catalog/compare/trim-finder', {
      vehicleIds: [M5, M4],
      constraints: { maxPrice: 100_000 }
    });
    expect(trim.status).toBe(200);
    expect(trim.cacheControl).toBe('public, max-age=30');
    expect(trim.body?.evaluated).toBe(true);
    const matches = trim.body?.matches as { id: string }[];
    const rejected = trim.body?.rejected as {
      id: string;
      failures: { constraint: string; actual: number | null }[];
    }[];
    expect(matches.map((item) => item.id)).toEqual([M4]);
    expect(rejected.map((item) => item.id)).toEqual([M5]);
    expect(rejected[0]?.failures).toEqual([{ constraint: 'maxPrice', actual: 123_300 }]);

    const unevaluated = await decisionApi(page, 'POST', '/api/v1/catalog/compare/trim-finder', {
      vehicleIds: [M5, M4],
      constraints: {}
    });
    expect(unevaluated.status).toBe(200);
    expect(unevaluated.body?.evaluated).toBe(false);
    expect(unevaluated.body?.matches).toEqual([]);

    const budget = await decisionApi(page, 'POST', '/api/v1/catalog/compare/reverse-budget', {
      monthlyPayment: 500,
      downPayment: 0,
      annualRatePct: 6,
      months: 60
    });
    expect(budget.status).toBe(200);
    expect(budget.cacheControl).toBe('public, max-age=30');
    expect(budget.body?.maxPrice).toBe(25_862.78);
    expect(budget.body?.principal).toBe(25_862.78);
    expect(budget.body?.low).toBe(24_659.22);
    expect(budget.body?.high).toBe(27_149.53);

    const invalidCases: { body: Record<string, unknown>; code: string }[] = [
      { body: { monthlyPayment: 0 }, code: 'decision.reverse_budget.monthly_payment' },
      { body: { monthlyPayment: 500, downPayment: -1 }, code: 'decision.reverse_budget.down_payment' },
      {
        body: { monthlyPayment: 500, annualRatePct: 6, months: 121 },
        code: 'decision.reverse_budget.months'
      },
      {
        body: { monthlyPayment: 500, annualRatePct: 61, months: 60 },
        code: 'decision.reverse_budget.rate'
      }
    ];
    for (const item of invalidCases) {
      const result = await decisionApi(page, 'POST', '/api/v1/catalog/compare/reverse-budget', item.body);
      expect(result.status, item.code).toBe(400);
      expect(result.body?.code).toBe(item.code);
      expect(result.cacheControl).toBe('no-store');
    }
  });
});
