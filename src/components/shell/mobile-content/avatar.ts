/**
 * The phone's avatar colour: one of eight hues from a hash of the person's name, dark enough that white initials, which are
 * 10-15px on a phone, pass 4.5:1 on every one. The desktop `Avatar` (src/components/avatar.tsx) draws initials on plain grey.
 */
const HUES = [212, 158, 24, 280, 340, 42, 190, 262];
const SATURATION = 42;
/** The lightest L at which white clears 4.5:1 on every hue is 36% (4.63:1 on teal, the worst). 35% keeps a margin of 0.3. */
const LIGHTNESS = 35;

/**
 * A stable colour for a person's avatar, from their name: `hsl(H 42% 35%)`, H one of eight hues. White text
 * on it is at least 4.8:1 for every hue. `MobileStageBoard` uses it for a card avatar that has no `color`; pass it as the
 * `color` of any other mobile avatar, or as the background of one you draw, so the same person has the same colour on every phone screen.
 */
export function mobileAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return `hsl(${HUES[hash % HUES.length]} ${SATURATION}% ${LIGHTNESS}%)`;
}
