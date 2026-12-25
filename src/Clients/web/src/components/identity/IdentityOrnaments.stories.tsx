import preview from '../../../.storybook/preview';
import { GirihDivider } from './GirihDivider';
import { OrosiLight } from './OrosiLight';
import { ParticleField } from './ParticleField';

const meta = preview.meta({
  title: 'Experience/IdentityOrnaments',
  parameters: { layout: 'padded' }
});

export const Ornaments = meta.story({
  render: () => (
    <div style={{ display: 'grid', gap: 24, width: 'min(680px, 100%)' }}>
      <div
        className="hero"
        style={{ borderRadius: 24, paddingBlock: 48, minHeight: 220 }}
      >
        <OrosiLight />
        <ParticleField className="hero-particles" />
        <div className="shell hero-inner">
          <h2>VELORA</h2>
          <p className="hero-lead">Orosi light and golden dust are decorative and calm-safe.</p>
        </div>
      </div>
      <GirihDivider />
    </div>
  )
});
