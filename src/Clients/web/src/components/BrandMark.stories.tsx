import preview from '../../.storybook/preview';
import { BrandLockup } from './BrandMark';

const meta = preview.meta({
  title: 'Brand/Lockup',
  parameters: { layout: 'centered' }
});

export const Horizontal = meta.story({
  render: () => <BrandLockup wordmark="VELORA" tagline="Chosen with confidence" />
});

export const VerticalMono = meta.story({
  render: () => <BrandLockup orientation="vertical" mono wordmark="VELORA" tagline="Chosen with confidence" />
});
