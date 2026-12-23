import { useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import { BrandAperture, BrandEmblem, BrandMark, BrandVelocity } from './BrandMark';
import { BrandPlayground } from './BrandPlayground';
import { ThemeStudio } from './ThemeStudio';
import { CurrencySwitcher } from './ui/CurrencySwitcher';
import { DataGrid, type DataGridColumn } from './ui/DataGrid';
import { FocusField } from './ui/FocusField';
import { GlassPanel } from './ui/GlassPanel';
import { GlowButton } from './ui/GlowButton';
import { HaloBadge } from './ui/HaloBadge';
import { KpiCard } from './ui/KpiCard';
import { MoneyText } from './ui/MoneyText';
import { PrismSheen } from './ui/PrismSheen';
import { ProvenanceBadge } from './ui/ProvenanceBadge';
import { StepProgress } from './ui/StepProgress';
import { StepUpDialog } from './ui/StepUpDialog';
import { UploadDropzone } from './ui/UploadDropzone';

interface DemoRow {
  id: string;
  label: string;
  state: string;
  order: number;
}

/**
 * Internal design-system gallery for the luminous component set and the
 * purchase / trust / operations primitives. It is not part of the public menu;
 * it exists so the primitives can be reviewed against every one of the 35
 * themes, the Theme Studio and the Brand Playground, and verified end to end.
 */
export function StyleGuidePage() {
  const { t } = useI18n();
  const [demoFile, setDemoFile] = useState<File | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const demoRows: DemoRow[] = [
    { id: 'aperture', label: t('styleGuide.logo.aperture'), state: t('detail.provenance.verified'), order: 1 },
    { id: 'velocity', label: t('styleGuide.logo.velocity'), state: t('detail.provenance.unverified'), order: 2 }
  ];

  const demoColumns: DataGridColumn<DemoRow>[] = [
    {
      key: 'label',
      header: t('styleGuide.components.label'),
      sortValue: (row) => row.label,
      cell: (row) => row.label
    },
    {
      key: 'state',
      header: t('detail.provenance.verified'),
      sortValue: (row) => row.order,
      cell: (row) => row.state
    }
  ];

  return (
    <main id="main-content" tabIndex={-1} className="shell style-guide">
      <section className="page-head">
        <p className="hero-kicker">{t('styleGuide.kicker')}</p>
        <h1>{t('styleGuide.title')}</h1>
        <p className="page-lead">{t('styleGuide.lead')}</p>
      </section>

      <div className="ui-gallery">
        <div className="ui-cell ui-cell-wide">
          <span className="ui-cell-label">{t('styleGuide.logo.label')}</span>
          <GlassPanel>
            <h3 className="ui-cell-title">{t('styleGuide.logo.title')}</h3>
            <p className="ui-cell-body">{t('styleGuide.logo.body')}</p>
            <div className="brand-logo-row">
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandMark />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.title')}</strong>
                  <span>{t('styleGuide.logo.hint')}</span>
                </span>
              </div>
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandMark mono className="brand-logo-mono" />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.mono')}</strong>
                </span>
              </div>
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandEmblem />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.emblem')}</strong>
                </span>
              </div>
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandAperture />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.aperture')}</strong>
                  <span>{t('styleGuide.logo.apertureHint')}</span>
                </span>
              </div>
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandVelocity />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.velocity')}</strong>
                  <span>{t('styleGuide.logo.velocityHint')}</span>
                </span>
              </div>
            </div>
          </GlassPanel>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.glass.label')}</span>
          <GlassPanel>
            <h3 className="ui-cell-title">{t('styleGuide.glass.title')}</h3>
            <p className="ui-cell-body">{t('styleGuide.glass.body')}</p>
          </GlassPanel>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.button.label')}</span>
          <div className="ui-row">
            <GlowButton>{t('styleGuide.button.solid')}</GlowButton>
            <GlowButton variant="outline">{t('styleGuide.button.outline')}</GlowButton>
          </div>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.field.label')}</span>
          <FocusField
            type="search"
            label={t('styleGuide.field.label')}
            placeholder={t('styleGuide.field.placeholder')}
            leading={
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  d="M10.5 3a7.5 7.5 0 1 0 4.55 13.46l4.24 4.25 1.42-1.42-4.25-4.24A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"
                  fill="currentColor"
                />
              </svg>
            }
          />
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.badge.label')}</span>
          <div className="ui-row">
            <HaloBadge>{t('styleGuide.badge.verified')}</HaloBadge>
            <HaloBadge>{t('styleGuide.badge.reference')}</HaloBadge>
          </div>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.prism.label')}</span>
          <PrismSheen>
            <strong>{t('styleGuide.prism.text')}</strong>
          </PrismSheen>
        </div>
      </div>

      <ThemeStudio />

      <BrandPlayground />

      <section aria-labelledby="styleguide-components-title">
        <div className="page-head">
          <p className="hero-kicker">{t('styleGuide.components.label')}</p>
          <h2 id="styleguide-components-title">{t('styleGuide.components.title')}</h2>
          <p className="page-lead">{t('styleGuide.components.body')}</p>
        </div>

        <div className="ui-gallery">
          <div className="ui-cell ui-cell-wide">
            <div className="card ui-component-demo">
              <span className="ui-cell-label">{t('styleGuide.components.demoPrice')}</span>
              <div className="ui-row">
                <MoneyText amount={128500} currency="USD" verified showBadge size="lg" />
                <ProvenanceBadge status="Verified" />
                <ProvenanceBadge status="Reference" />
              </div>
              <CurrencySwitcher />
            </div>
          </div>

          <div className="ui-cell">
            <div className="card ui-component-demo">
              <span className="ui-cell-label">{t('styleGuide.components.preview')}</span>
              <StepProgress
                label={t('sales.progress')}
                current={1}
                steps={[
                  t('header.nav.cart'),
                  t('sales.requestTitle'),
                  t('sales.myQuotations'),
                  t('orders.title')
                ]}
              />
            </div>
          </div>

          <div className="ui-cell">
            <div className="card ui-component-demo">
              <span className="ui-cell-label">{t('styleGuide.components.demoUpload')}</span>
              <UploadDropzone file={demoFile} onFile={setDemoFile} label={t('upload.financeHint')} />
            </div>
          </div>

          <div className="ui-cell">
            <div className="card ui-component-demo">
              <span className="ui-cell-label">{t('admin.chart.title')}</span>
              <KpiCard
                label={t('admin.kpi.leads')}
                value="24"
                sub={t('styleGuide.components.preview')}
                trend={[3, 5, 4, 8, 6, 9]}
                trendLabel={t('admin.chart.title')}
              />
            </div>
          </div>

          <div className="ui-cell">
            <div className="card ui-component-demo">
              <span className="ui-cell-label">{t('styleGuide.components.demoStepUp')}</span>
              <div className="ui-row">
                <button type="button" className="button" onClick={() => setDialogOpen(true)}>
                  {t('styleGuide.components.demoStepUp')}
                </button>
              </div>
              <p className="ui-demo-note">{t('stepUp.note')}</p>
            </div>
          </div>

          <div className="ui-cell ui-cell-wide">
            <div className="card ui-component-demo">
              <span className="ui-cell-label">{t('styleGuide.components.label')}</span>
              <DataGrid
                rows={demoRows}
                columns={demoColumns}
                rowKey={(row) => row.id}
                caption={t('styleGuide.components.label')}
                captionVisible
                empty={t('admin.empty')}
              />
            </div>
          </div>
        </div>
      </section>

      <p className="ui-note">{t('styleGuide.note')}</p>

      <StepUpDialog
        open={dialogOpen}
        title={t('styleGuide.components.demoStepUp')}
        description={t('styleGuide.components.demoStepUpBody')}
        confirmLabel={t('stepUp.confirm')}
        onConfirm={() => setDialogOpen(false)}
        onCancel={() => setDialogOpen(false)}
      />
    </main>
  );
}
