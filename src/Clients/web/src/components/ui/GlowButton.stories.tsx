import { useEffect, useState, type ReactNode } from 'react';
import preview from '../../../.storybook/preview';
import type { ActionButtonStatus } from '../../experience/actionButtonState';
import { GlowButton } from './GlowButton';
import { useActionButton } from './useActionButton';

const meta = preview.meta({
  title: 'UI/GlowButton',
  parameters: { layout: 'centered' }
});

const labels = {
  loading: 'Processing…',
  success: 'Completed',
  error: 'Failed; try again'
};

function StateButtons({
  statuses,
  appearance = 'glow'
}: {
  statuses: ActionButtonStatus[];
  appearance?: 'glow' | 'classic';
}) {
  return (
    <div className="ui-row">
      {statuses.map((status) => (
        <GlowButton key={status} appearance={appearance} status={status} labels={labels}>
          Continue
        </GlowButton>
      ))}
      <GlowButton appearance={appearance} disabled>
        Disabled
      </GlowButton>
    </div>
  );
}

function CalmScope({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.experience;
    root.dataset.experience = 'calm';
    return () => {
      if (previous === undefined) delete root.dataset.experience;
      else root.dataset.experience = previous;
    };
  }, []);
  return <>{children}</>;
}

export const States = meta.story({
  render: () => <StateButtons statuses={['idle', 'loading', 'success', 'error']} />
});

export const ClassicStates = meta.story({
  render: () => <StateButtons appearance="classic" statuses={['idle', 'loading', 'success', 'error']} />
});

export const CalmStates = meta.story({
  render: () => (
    <CalmScope>
      <StateButtons appearance="classic" statuses={['success', 'error']} />
    </CalmScope>
  )
});

function HookHarness() {
  const [resetKey, setResetKey] = useState(0);
  const [runs, setRuns] = useState(0);
  const action = useActionButton({ successMs: 0, resetKey });

  function runSuccess(): void {
    void action.run(() => {
      setRuns((count) => count + 1);
      return true;
    });
  }

  function runFailure(): void {
    void action.run(() => {
      setRuns((count) => count + 1);
      return false;
    });
  }

  function runTwice(): void {
    const first = action.run(async () => {
      setRuns((count) => count + 1);
      await Promise.resolve();
      return true;
    });
    const second = action.run(() => {
      setRuns((count) => count + 1);
      return true;
    });
    void Promise.all([first, second]);
  }

  return (
    <div className="ui-row">
      <button type="button" className="button" onClick={runSuccess}>
        Run success
      </button>
      <button type="button" className="button" onClick={runFailure}>
        Run failure
      </button>
      <button type="button" className="button" onClick={runTwice}>
        Run twice
      </button>
      <button type="button" className="button" onClick={action.reset}>
        Reset
      </button>
      <button type="button" className="button" onClick={() => setResetKey((key) => key + 1)}>
        Change reset key
      </button>
      <output data-testid="hook-status">{action.status}</output>
      <output data-testid="run-count">{runs}</output>
    </div>
  );
}

export const HookPersistent = meta.story({
  render: () => <HookHarness />
});
