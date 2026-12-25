import { GlowButton, type GlowButtonProps } from './GlowButton';

/**
 * Shared Button entry point. It delegates to `GlowButton` + `useActionButton`
 * so every button keeps the existing idle/loading/success/error visuals, live
 * announcements, click lock and `disabled` semantics.
 */
export function Button(props: GlowButtonProps) {
  return <GlowButton {...props} />;
}
