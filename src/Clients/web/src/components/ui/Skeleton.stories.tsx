import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import preview from '../../../.storybook/preview';
import { Skeleton } from './Skeleton';

const meta = preview.meta({
  title: 'UI/Skeleton',
  parameters: { layout: 'padded' }
});

const storyStack: CSSProperties = {
  display: 'grid',
  gap: 24,
  width: 'min(960px, 100%)',
  minWidth: 0
};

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

export const Presets = meta.story({
  render: () => (
    <div style={storyStack}>
      <Skeleton preset="text" count={4} label="Loading summary" />
      <Skeleton preset="media" count={2} label="Loading media" />
      <Skeleton preset="gallery" count={4} label="Loading gallery" />
      <Skeleton preset="table" count={4} columns={4} label="Loading table" />
      <Skeleton preset="chart" count={8} label="Loading chart" />
      <Skeleton preset="form" count={3} label="Loading form" />
    </div>
  )
});

export const VehicleCards = meta.story({
  render: () => (
    <div style={storyStack}>
      <Skeleton
        preset="card"
        count={3}
        label="Loading vehicles"
        className="vehicle-grid"
      />
    </div>
  )
});

export const BrandCards = meta.story({
  render: () => (
    <div style={storyStack}>
      <Skeleton
        preset="card"
        variant="brand"
        count={4}
        label="Loading brands"
        className="brand-grid"
      />
    </div>
  )
});

export const CompactAndKpi = meta.story({
  render: () => (
    <div style={storyStack}>
      <Skeleton preset="card" variant="kpi" count={4} className="admin-kpis" label="Loading metrics" />
      <Skeleton preset="card" variant="compact" count={2} label="Loading cards" />
    </div>
  )
});

export const Composite = meta.story({
  render: () => (
    <div style={storyStack}>
      <Skeleton label="Loading listing" className="listing-skeleton">
        <Skeleton decorative className="listing-ad">
          <Skeleton decorative className="listing-media" preset="gallery" count={3} />
          <Skeleton decorative className="listing-panel">
            <Skeleton decorative preset="text" count={1} className="listing-skeleton-title" />
            <Skeleton decorative preset="text" count={1} className="listing-skeleton-sub" />
            <Skeleton decorative preset="text" count={2} className="listing-skeleton-price" />
            <Skeleton decorative preset="card" variant="kpi" count={3} className="listing-skeleton-specs" />
            <Skeleton decorative preset="text" count={1} className="listing-skeleton-primary" />
          </Skeleton>
        </Skeleton>
        <Skeleton decorative className="listing-facts">
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-facts-title" />
          <Skeleton decorative preset="text" count={4} className="listing-skeleton-facts-grid" />
        </Skeleton>
      </Skeleton>
    </div>
  )
});

export const CalmVehicleCards = meta.story({
  render: () => (
    <CalmScope>
      <div style={storyStack}>
        <Skeleton preset="card" count={2} label="Loading vehicles" className="vehicle-grid" />
      </div>
    </CalmScope>
  )
});

function RemountHarness() {
  const [hostKey, setHostKey] = useState(0);

  return (
    <div style={storyStack}>
      <div className="ui-row">
        <button
          type="button"
          className="button"
          data-testid="remount-skeleton"
          onClick={() => setHostKey((key) => key + 1)}
        >
          Remount skeleton
        </button>
      </div>
      <button type="button" className="button" data-testid="focus-before-skeleton">
        Before skeleton
      </button>
      <div data-testid="skeleton-host">
        <Skeleton
          key={hostKey}
          preset="card"
          count={2}
          delay={180}
          label="Loading vehicles"
          className="vehicle-grid"
        />
      </div>
      <button type="button" className="button" data-testid="focus-after-skeleton">
        After skeleton
      </button>
    </div>
  );
}

export const Harness = meta.story({
  name: 'Remount harness',
  render: () => <RemountHarness />
});
