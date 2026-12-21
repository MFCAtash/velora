import preview from '../.storybook/preview';
import { StyleGuidePage } from './components/StyleGuidePage';

const meta = preview.meta({
  component: StyleGuidePage,
  parameters: {
    layout: 'fullscreen'
  }
});

export const Default = meta.story({});
