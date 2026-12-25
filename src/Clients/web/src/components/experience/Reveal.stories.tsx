import { useEffect } from 'react';
import preview from '../../../.storybook/preview';
import { useI18n } from '../../i18n/useI18n';
import { Reveal, Stagger } from './Reveal';

const meta = preview.meta({
  title: 'Experience/MotionPrimitives',
  parameters: { layout: 'padded' }
});

function RevealExample() {
  const { t } = useI18n();
  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 680 }}>
      <Reveal as="h2" text={t('experimentLab.typographyTitle')} variant="word" />
      <Reveal text={t('experimentLab.typographyLead')} variant="line" />
      <Reveal text={t('experimentLab.previewBody')} variant="mask" />
    </div>
  );
}

export const RevealVariants = meta.story({
  render: () => <RevealExample />
});

export const StaggerList = meta.story({
  render: function StaggerExample() {
    const { t } = useI18n();
    return (
      <Stagger stepMs={60} style={{ display: 'grid', gap: 10 }}>
        <p>{t('experimentLab.previewBody')}</p>
        <p>{t('experimentLab.typographyLead')}</p>
        <p>{t('experimentLab.contrastHint')}</p>
      </Stagger>
    );
  }
});

export const CalmStatic = meta.story({
  name: 'Calm static',
  render: function CalmStory() {
    const { t } = useI18n();
    useEffect(() => {
      const root = document.documentElement;
      const previous = root.dataset.experience;
      root.dataset.experience = 'calm';
      return () => {
        if (previous === undefined) delete root.dataset.experience;
        else root.dataset.experience = previous;
      };
    }, []);
    return (
      <div style={{ display: 'grid', gap: 12, maxWidth: 680 }}>
        <Reveal as="h2" text={t('experimentLab.typographyTitle')} variant="word" />
        <Reveal text={t('experimentLab.previewBody')} variant="mask" />
      </div>
    );
  }
});
