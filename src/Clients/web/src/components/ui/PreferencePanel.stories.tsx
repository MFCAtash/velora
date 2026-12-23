import preview from '../../../.storybook/preview';
import { PreferencePanel } from './PreferencePanel';

const meta = preview.meta({
  title: 'UI/PreferencePanel',
  parameters: { layout: 'centered' }
});

export const Collapsed = meta.story({
  render: () => <PreferencePanel />
});
