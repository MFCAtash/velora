import { useState, type CSSProperties } from 'react';
import preview from '../../../.storybook/preview';
import { useI18n } from '../../i18n/useI18n';
import { BeforeAfter } from './BeforeAfter';
import { ImageReveal } from './ImageReveal';
import { PeekPreview } from './PeekPreview';
import { Range } from './Range';

const meta = preview.meta({
  title: 'UI/ExperiencePrimitives',
  parameters: { layout: 'padded' }
});

const storyStack: CSSProperties = {
  display: 'grid',
  gap: 20,
  width: 'min(680px, 100%)',
  minWidth: 0
};

function RangeHarness() {
  const [value, setValue] = useState(45);
  return (
    <div style={storyStack}>
      <Range
        id="range-harness"
        label="Reflect angle"
        min={0}
        max={100}
        value={value}
        valueText={`${value}%`}
        onChange={(event) => setValue(Number(event.currentTarget.value))}
      />
      <Range
        id="range-loading"
        label="Loading range"
        min={0}
        max={100}
        defaultValue={30}
        loading
        valueText="30%"
      />
      <Range
        id="range-error"
        label="Error range"
        min={0}
        max={100}
        defaultValue={10}
        error="Choose a value within the allowed range."
        valueText="10%"
      />
      <Range id="range-disabled" label="Disabled range" min={0} max={100} defaultValue={20} disabled />
    </div>
  );
}

export const RangeStates = meta.story({
  render: () => <RangeHarness />
});

export const Peek = meta.story({
  render: function PeekStory() {
    const { t } = useI18n();
    return (
      <div style={storyStack}>
        <PeekPreview
          label={t('peek.region', { name: 'VELORA GT' })}
          triggerLabel={t('peek.trigger')}
          triggerClassName="button"
          triggerContent={<span aria-hidden="true">◎</span>}
        >
          <div className="peek-media">
            <img src="/og-image.png" alt="" width={640} height={420} />
          </div>
          <p className="peek-eyebrow">VELORA · Coupe · 2026</p>
          <h4 className="peek-title">VELORA GT</h4>
          <p className="peek-hint">{t('peek.hint')}</p>
        </PeekPreview>
      </div>
    );
  }
});

export const BeforeAfterStory = meta.story({
  name: 'BeforeAfter',
  render: function BeforeAfterExample() {
    const { t } = useI18n();
    return (
      <div style={storyStack}>
        <BeforeAfter
          beforeSrc="/og-image.png"
          afterSrc="/apple-touch-icon.png"
          beforeAlt="Original finish"
          afterAlt="Restored finish"
          beforeLabel={t('beforeAfter.slider')}
          afterLabel={t('imageReveal.toggle')}
        />
      </div>
    );
  }
});

export const ImageRevealStory = meta.story({
  name: 'ImageReveal',
  render: function ImageRevealExample() {
    return (
      <div style={storyStack}>
        <ImageReveal
          src="/og-image.png"
          detailSrc="/apple-touch-icon.png"
          alt="Vehicle exterior"
          detailAlt="Vehicle detail layer"
        />
      </div>
    );
  }
});
