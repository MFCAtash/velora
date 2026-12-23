import preview from '../../.storybook/preview';
import { NotFound } from './NotFound';

const meta = preview.meta({
  title: 'Utility/NotFound',
  parameters: { layout: 'centered' }
});

export const Default = meta.story({
  render: () => <NotFound />
});
