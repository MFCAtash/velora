import preview from '../../../.storybook/preview';
import { PreferencePanel } from './PreferencePanel';

const meta = preview.meta({
  title: 'UI/PreferencePanel',
  parameters: { layout: 'centered' }
});

export const Collapsed = meta.story({
  render: () => <PreferencePanel />
});

export const Expanded = meta.story({
  parameters: { layout: 'padded' },
  render: () => <PreferencePanel initialOpen />
});
