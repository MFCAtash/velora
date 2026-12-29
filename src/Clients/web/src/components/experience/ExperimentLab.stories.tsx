import preview from '../../../.storybook/preview';
import { ExperimentLab } from './ExperimentLab';

const meta = preview.meta({
  title: 'Experience/ExperimentLab',
  parameters: { layout: 'padded' }
});

export const Calm = meta.story({
  render: () => (
    <ExperimentLab
      initialPreset="calm"
      initialDensity="comfortable"
      initialTier="static"
      initialFocusMode={false}
    />
  )
});

export const Balanced = meta.story({
  render: () => (
    <ExperimentLab
      initialPreset="balanced"
      initialDensity="comfortable"
      initialTier="medium"
      initialFocusMode={false}
    />
  )
});

export const ShowcaseCompact = meta.story({
  render: () => (
    <ExperimentLab
      initialPreset="showcase"
      initialDensity="compact"
      initialTier="high"
      initialFocusMode={false}
    />
  )
});

export const Spacious = meta.story({
  render: () => (
    <ExperimentLab
      initialPreset="calm"
      initialCalm
      initialDensity="spacious"
      initialTier="static"
      initialFocusMode={false}
    />
  )
});

export const FocusMode = meta.story({
  render: () => (
    <ExperimentLab
      initialPreset="balanced"
      initialCalm={false}
      initialDensity="comfortable"
      initialTier="medium"
      initialFocusMode
    />
  )
});
