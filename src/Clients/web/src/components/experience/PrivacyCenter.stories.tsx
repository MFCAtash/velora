import preview from '../../../.storybook/preview';
import { PrivacyCenter } from './PrivacyCenter';

const meta = preview.meta({
  title: 'Experience/PrivacyCenter',
  parameters: { layout: 'fullscreen' }
});

export const Open = meta.story({
  render: () => <PrivacyCenter open onClose={() => undefined} />
});
