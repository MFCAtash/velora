import preview from '../../.storybook/preview';
import { LanguageSwitch } from './LanguageSwitch';

const meta = preview.meta({
  title: 'I18n/LanguageSwitch',
  parameters: { layout: 'centered' }
});

export const Default = meta.story({
  render: () => <LanguageSwitch />
});
