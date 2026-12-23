import preview from '../../../.storybook/preview';
import { DefaultErrorFallback } from './DefaultErrorFallback';

const meta = preview.meta({
  title: 'UI/ErrorFallback',
  parameters: { layout: 'centered' }
});

export const Default = meta.story({
  render: () => <DefaultErrorFallback onRetry={() => undefined} />
});
