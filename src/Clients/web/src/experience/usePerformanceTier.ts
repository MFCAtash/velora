import { useExperience } from './experienceStore';
import {
  readDeviceSignals,
  resolveDeviceTier,
  resolveInitialTier,
  TierHysteresis,
  type DeviceSignals
} from './deviceTier';

export {
  readDeviceSignals,
  resolveDeviceTier,
  resolveInitialTier,
  TierHysteresis,
  type DeviceSignals
};

/** React hook exposing the resolved tier and explicit-tier setter. */
export function usePerformanceTier() {
  const experience = useExperience();
  return {
    tier: experience.tier,
    explicitTier: experience.explicitTier,
    setTier: experience.setTier
  };
}
