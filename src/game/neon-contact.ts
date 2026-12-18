import { ROAD_W, SPR_S } from './config';
import { lampPose } from './lights';

// Width of the foot, post or cart body in logical atlas pixels. The palm
// crown, umbrella, sign face and billboard overhang the driveable shoulder.
const widths: Record<string, number> = {
  city_lamp_lit: 10, neon_palm_lit: 10, hydrant: 14, signal_lit: 12,
  food_cart_lit: 42, bus_stop_lit: 68, neon_billboard_lit: 64,
  sign_left: 6, sign_right: 6, crowd: 60,
};

/** Half-width in the road coordinates used by both the layout and Race. */
export function neonHit(name: string, scale: number): number {
  const size = lampPose(name, 0)?.size ?? 1;
  return (widths[name] ?? 0) * scale * size * SPR_S / (2 * ROAD_W);
}
