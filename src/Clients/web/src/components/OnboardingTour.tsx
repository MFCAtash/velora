import { useId } from 'react';
import { createPortal } from 'react-dom';
import {
  completeOnboarding,
  setTourStep,
  skipOnboarding,
  useTourState
} from '../experience/onboarding';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { useModalDialog } from './ui/useModalDialog';

interface TourStep {
  title: MessageKey;
  body: MessageKey;
}

const onboardingSteps: readonly TourStep[] = [
  { title: 'onboarding.step.1.title', body: 'onboarding.step.1.body' },
  { title: 'onboarding.step.2.title', body: 'onboarding.step.2.body' },
  { title: 'onboarding.step.3.title', body: 'onboarding.step.3.body' }
];

/**
 * Replayable 3-step tour (tooltip/onboarding/narrative-tour rows). It is a
 * proper modal dialog: focus moves in, Tab is trapped, Escape skips, focus
 * returns to the trigger on close, and the completion marker is a cookie that
 * Privacy Center can clear. The tour never auto-opens as a blocking overlay.
 */
export function OnboardingTour() {
  const { t } = useI18n();
  const { open, step } = useTourState();
  const { dialogRef, initialFocusRef } = useModalDialog(open, skipOnboarding);
  const titleId = useId();
  const bodyId = useId();

  if (!open) return null;

  const safeStep = Math.min(Math.max(step, 0), onboardingSteps.length - 1);
  const current = onboardingSteps[safeStep]!;
  const isFirst = safeStep === 0;
  const isLast = safeStep === onboardingSteps.length - 1;

  const content = (
    <div
      className="privacy-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) skipOnboarding();
      }}
    >
      <div
        ref={dialogRef}
        className="privacy-dialog onboarding-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        data-onboarding-tour="true"
        data-onboarding-step={safeStep + 1}
      >
        <div className="privacy-head">
          <h2 id={titleId}>{t('onboarding.title')}</h2>
          <button
            type="button"
            className="privacy-close"
            data-onboarding-close="true"
            onClick={skipOnboarding}
          >
            {t('onboarding.close')}
          </button>
        </div>

        <p className="privacy-intro">{t('onboarding.intro')}</p>

        <div className="onboarding-step" aria-live="polite">
          <p className="onboarding-progress">
            {t('onboarding.stepOf', { current: safeStep + 1, total: onboardingSteps.length })}
          </p>
          <h3>{t(current.title)}</h3>
          <p id={bodyId} className="privacy-intro">
            {t(current.body)}
          </p>
        </div>

        <div className="onboarding-actions">
          <button type="button" data-onboarding-skip="true" onClick={skipOnboarding}>
            {t('onboarding.skip')}
          </button>
          <div className="onboarding-nav">
            <button
              type="button"
              data-onboarding-back="true"
              disabled={isFirst}
              onClick={() => setTourStep(safeStep - 1)}
            >
              {t('onboarding.back')}
            </button>
            <button
              ref={initialFocusRef}
              type="button"
              className="onboarding-primary"
              data-onboarding-next="true"
              onClick={() => {
                if (isLast) completeOnboarding();
                else setTourStep(safeStep + 1);
              }}
            >
              {isLast ? t('onboarding.finish') : t('onboarding.next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document === 'undefined' ? content : createPortal(content, document.body);
}
