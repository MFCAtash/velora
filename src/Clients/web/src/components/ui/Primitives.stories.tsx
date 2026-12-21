import preview from '../../../.storybook/preview';
import { GlassPanel } from './GlassPanel';
import { GlowButton } from './GlowButton';
import { HaloBadge } from './HaloBadge';
import { ProvenanceBadge } from './ProvenanceBadge';
import { StepProgress } from './StepProgress';

const meta = preview.meta({
  title: 'UI/Primitives',
  parameters: { layout: 'centered' }
});

export const Buttons = meta.story({
  render: () => (
    <div className="ui-row">
      <GlowButton>Reserve inspection</GlowButton>
      <GlowButton variant="outline">View details</GlowButton>
    </div>
  )
});

export const Badges = meta.story({
  render: () => (
    <div className="chip-row">
      <HaloBadge>Reference price</HaloBadge>
      <HaloBadge glyph={false}>Confirmed spec</HaloBadge>
      <ProvenanceBadge status="Verified" source="Workshop" />
      <ProvenanceBadge status="Pending" compact />
    </div>
  )
});

export const Surface = meta.story({
  render: () => (
    <GlassPanel>
      <p>Frosted glass surface built from theme tokens.</p>
    </GlassPanel>
  )
});

export const Steps = meta.story({
  render: () => (
    <StepProgress label="Checkout progress" steps={['Review', 'Payment', 'Confirm']} current={1} />
  )
});