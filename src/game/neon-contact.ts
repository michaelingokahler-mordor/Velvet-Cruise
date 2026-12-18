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

/** At two segments ahead a prop's foot reaches the car body (row 146
 * on level ground in Classic). Test only the part of this step for which
 * the foot is alongside the car. A slow frame can skip the entire prop. */
export function neonContact(x0: number, z0: number, x1: number, z1: number,
                            x: number, z: number, radius: number): boolean {
  const front = 2;
  if (z > z1 + front || z < z0) return false;
  const slope = z1 > z0 ? (x1 - x0) / (z1 - z0) : 0;
  const enter = x0 + slope * Math.max(0, z - front - z0);
  const leave = x1 - slope * Math.max(0, z1 - z);
  return Math.min(enter, leave) < x + radius && Math.max(enter, leave) > x - radius;
}
