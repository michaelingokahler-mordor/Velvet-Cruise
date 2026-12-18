import { ROAD_W, SPR_S } from './config';

// Widths of tree trunks, posts and feet in logical pixels, common to
// both atlases. For rounded stones use the first broad row above the tip.
const widths: Record<string, number> = {
  lake_spruce: 8, birch: 6, lake_rock: 32, lantern_lit: 8,
  sign_left: 6, sign_right: 6, crowd: 60,
};

/** Radius of a solid base in road half-widths. Water scenery stays clear. */
export function lakeHit(name: string, scale: number): number {
  return (widths[name] ?? 0) * scale * SPR_S / (2 * ROAD_W);
}
