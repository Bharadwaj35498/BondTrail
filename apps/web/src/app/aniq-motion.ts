/** Minimum gap between two wheel or keyboard navigations, in ms. */
export const NAVIGATION_THROTTLE_MS = 800;

/** Seconds the wheel takes to turn one position. */
export const WHEEL_TURN_DURATION = 0.8;

/** Triangle wave in [0, 1] that reverses smoothly at each cycle boundary. */
export function smoothOscillation(time: number, frequency: number): number {
  const t = (time * frequency) % 2;
  return t <= 1 ? t : 2 - t;
}
