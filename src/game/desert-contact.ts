import { ROAD_W, SPR_S } from './config';

// Base widths in logical atlas pixels. Measure the rounded red boulder
// five rows above its single-pixel tip, where the base widens.
const widths: Record<string, number> = {
  saguaro: 14, cactus: 26, mesa_rock: 100, red_rock: 48,
  sign_left: 6, sign_right: 6, barrels: 36, crowd: 60,
};

/** Radius of the solid base in road half-widths, independent of atlas density. */
export function desertHit(name: string, scale: number): number {
  return (widths[name] ?? 0) * scale * SPR_S / (2 * ROAD_W);
}
