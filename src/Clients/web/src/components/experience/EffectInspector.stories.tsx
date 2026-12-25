import { useEffect } from 'react';
import preview from '../../../.storybook/preview';
import { effectRegistry } from '../../experience/effectRegistry';
import { createNoopEffect, motionDirector } from '../../experience/motionDirector';
import { EffectInspector } from './EffectInspector';

const meta = preview.meta({
  title: 'Experience/EffectInspector',
  parameters: { layout: 'padded' }
});

const demoEffects = [
  createNoopEffect('demo-ambient-glow', { priority: 10, cost: 'light' }),
  createNoopEffect('demo-hero-parallax', { priority: 20, cost: 'medium', requires: ['motion', 'visibility'] }),
  createNoopEffect('demo-particle-field', { priority: 30, cost: 'heavy', requires: ['motion', 'visibility', 'fine-pointer'] })
];

function InspectorHarness() {
  useEffect(() => {
    const disposers = demoEffects.map((effect) => effectRegistry.register(effect));
    motionDirector.refresh();
    return () => {
      for (const dispose of disposers) dispose();
      motionDirector.unmountAll();
      motionDirector.resume();
    };
  }, []);
  return <EffectInspector />;
}

export const Default = meta.story({
  render: () => <InspectorHarness />
});
