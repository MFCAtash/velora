import preview from '../../.storybook/preview';
import { ThemeStudio } from './ThemeStudio';

const meta = preview.meta({
  title: 'Theme/ThemeStudio',
  parameters: { layout: 'padded' }
});

export const Default = meta.story({
  render: () => <ThemeStudio />
});
