import { useEffect, useId, useState } from 'react';
import type { EffectCost } from '../../experience/effectRegistry';
import { motionDirector, type MotionDirector, type MotionDirectorSnapshot } from '../../experience/motionDirector';
import { useI18n } from '../../i18n/useI18n';

const costKeys: Record<EffectCost, 'effectInspector.cost.light' | 'effectInspector.cost.medium' | 'effectInspector.cost.heavy'> = {
  light: 'effectInspector.cost.light',
  medium: 'effectInspector.cost.medium',
  heavy: 'effectInspector.cost.heavy'
};

export interface EffectInspectorProps {
  director?: MotionDirector;
}

/**
 * Dev/QA Effect Inspector (F3 capability 88). It reads the Motion Director
 * snapshot: resolved context, pause state and every registered effect with its
 * priority, cost, requirements and whether it is runnable/mounted. It is not
 * mounted on production routes; Storybook and `?motionDebug=1` expose it.
 */
export function EffectInspector({ director = motionDirector }: EffectInspectorProps) {
  const { t } = useI18n();
  const titleId = useId();
  const [snapshot, setSnapshot] = useState<MotionDirectorSnapshot>(() => director.snapshot());

  useEffect(() => {
    const update = () => setSnapshot(director.snapshot());
    update();
    return director.subscribe(update);
  }, [director]);

  const { context, paused, hidden, effects } = snapshot;

  return (
    <section className="effect-inspector" aria-labelledby={titleId}>
      <header className="effect-inspector-head">
        <h2 id={titleId}>{t('effectInspector.title')}</h2>
        <p>{t('effectInspector.lead')}</p>
      </header>

      <dl className="effect-inspector-context" data-inspector-context="true">
        <div>
          <dt>{t('effectInspector.preset')}</dt>
          <dd>{context.preset}</dd>
        </div>
        <div>
          <dt>{t('effectInspector.tier')}</dt>
          <dd>{context.tier}</dd>
        </div>
        <div>
          <dt>{t('effectInspector.paused')}</dt>
          <dd>{paused ? t('effectInspector.yes') : t('effectInspector.no')}</dd>
        </div>
        <div>
          <dt>{t('effectInspector.hidden')}</dt>
          <dd>{hidden ? t('effectInspector.yes') : t('effectInspector.no')}</dd>
        </div>
        <div>
          <dt>{t('effectInspector.reducedMotion')}</dt>
          <dd>{context.reducedMotion ? t('effectInspector.yes') : t('effectInspector.no')}</dd>
        </div>
        <div>
          <dt>{t('effectInspector.saveData')}</dt>
          <dd>{context.saveData ? t('effectInspector.yes') : t('effectInspector.no')}</dd>
        </div>
        <div>
          <dt>{t('effectInspector.finePointer')}</dt>
          <dd>{context.finePointer ? t('effectInspector.yes') : t('effectInspector.no')}</dd>
        </div>
      </dl>

      <div className="effect-inspector-actions">
        <button
          type="button"
          className="button"
          data-inspector-action={paused ? 'resume' : 'pause'}
          onClick={() => {
            if (paused) director.resume();
            else director.pause();
            setSnapshot(director.snapshot());
          }}
        >
          {paused ? t('effectInspector.resume') : t('effectInspector.pause')}
        </button>
        <button
          type="button"
          className="button button-ghost"
          data-inspector-action="refresh"
          onClick={() => {
            director.refresh();
            setSnapshot(director.snapshot());
          }}
        >
          {t('effectInspector.refresh')}
        </button>
      </div>

      {effects.length === 0 ? (
        <p className="effect-inspector-empty">{t('effectInspector.empty')}</p>
      ) : (
        <div className="effect-inspector-table-wrap">
          <table className="effect-inspector-table">
            <thead>
              <tr>
                <th scope="col">{t('effectInspector.effect')}</th>
                <th scope="col">{t('effectInspector.cost')}</th>
                <th scope="col">{t('effectInspector.priority')}</th>
                <th scope="col">{t('effectInspector.runnable')}</th>
                <th scope="col">{t('effectInspector.mounted')}</th>
              </tr>
            </thead>
            <tbody>
              {effects.map((effect) => (
                <tr key={effect.id} data-inspector-effect={effect.id}>
                  <th scope="row">{effect.id}</th>
                  <td>{t(costKeys[effect.cost])}</td>
                  <td>{effect.priority}</td>
                  <td>{effect.runnable ? t('effectInspector.yes') : t('effectInspector.no')}</td>
                  <td>{effect.mounted ? t('effectInspector.yes') : t('effectInspector.no')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
