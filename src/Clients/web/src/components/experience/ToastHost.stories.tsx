import { useEffect } from 'react';
import preview from '../../../.storybook/preview';
import { dismissAllToasts, showToast } from '../../experience/toastStore';
import { ToastHost } from './ToastHost';

function ToastStory({ alert = false }: { alert?: boolean }) {
  useEffect(() => {
    if (alert) {
      showToast({ messageKey: 'toast.undoFailed', tone: 'alert' });
    } else {
      showToast({
        messageKey: 'toast.favorite.added',
        variables: { name: 'BMW M5 Competition' },
        scope: 'favorites',
        undo: () => undefined
      });
    }
    return () => dismissAllToasts();
  }, [alert]);

  return <ToastHost durationMs={3_600_000} />;
}

const meta = preview.meta({
  title: 'Experience/ToastHost',
  parameters: { layout: 'fullscreen' }
});

export const WithUndo = meta.story({
  render: () => <ToastStory />
});

export const Alert = meta.story({
  render: () => <ToastStory alert />
});
