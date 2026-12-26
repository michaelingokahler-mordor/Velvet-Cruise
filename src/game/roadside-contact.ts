import { ROAD_W, SPR_S } from './config';
import { lampPose } from './lights';
import type { SprInst } from './track';

// Logical atlas pixels at the base, before horizontal mirroring. The second
// number locates an off-centre trunk or foundation relative to the anchor.
// PROP_INFO still sets placement clearance, including the overhanging art.
const bases: Record<string, [width: number, centre?: number]> = {
  palm_a: [8], palm_b: [8], palm_c: [8], palm_d: [8], palm_e: [7],
  palm_f: [16, 6], palm_g: [7], palm_h: [8],
  rock_a: [56], rock_b: [36], rock_dark: [52], snow_rock: [52],
  house: [92], house_lit: [92], shack: [84], lifeguard: [56], surfboards: [32],
  cove_villa_loggia_lit: [90], cove_villa_tower_lit: [90],
  shack_lagoon: [100], shack_veranda: [100],
  billboard_a: [60], billboard_b: [60], crowd: [60],
  sign_left: [6], sign_right: [6], ice_sign: [7, -.5],
  beach_rail: [51, -.5], umbrella_a: [2], umbrella_b: [2],
  lamp_lit: [8], hwy_lamp_lit: [10],
  cypress: [15, .5], cyp_c: [43], cyp_d: [15, 4.5], cyp_e: [11, 5.5],
  stone_pine: [8, -3.5], cypress_tall: [5], olive: [16],
  barrels: [36], haybale: [24], windmill: [32],
  pine: [8], redwood: [40], log: [60], cabin_lit: [79, -4.5],
  snow_pine: [8], snow_fir: [8], snow_pole: [10], snowman: [18], snow_log: [60],
  dead_tree: [11, .5], snow_dead_tree: [11, .5],
  night_pine: [8], night_pine_b: [5], night_pine_c: [8, -.5],
  night_pine_d: [36, -4.5], night_pine_e: [6, -.5],
};

/** Fit a generic roadside obstacle without moving it or changing its drawing anchor. */
export function fitRoadsideBase(p: SprInst, name = p.name, widthRatio = 1): void {
  const base = bases[name];
  if (!base) return;
  const [width, centre = 0] = base;
  const unit = p.scale * widthRatio * (lampPose(name, p.x)?.size ?? 1) * SPR_S / ROAD_W;
  p.hit = width * unit / 2;
  if (centre || p.hitOffset) p.hitOffset = centre * unit * (p.flip ? -1 : 1);
}

// The foot of a prop two segments ahead reaches the car body at row 146
// on level ground in Classic. Only sweep sideways while the car is beside it.
export const CAR_FRONT_SEGMENTS = 2;

export function sweptContact(x0: number, z0: number, x1: number, z1: number,
                             x: number, z: number, radius: number): boolean {
  if (z > z1 + CAR_FRONT_SEGMENTS || z < z0) return false;
  const slope = z1 > z0 ? (x1 - x0) / (z1 - z0) : 0;
  const enter = x0 + slope * Math.max(0, z - CAR_FRONT_SEGMENTS - z0);
  const leave = x1 - slope * Math.max(0, z1 - z);
  return Math.min(enter, leave) < x + radius && Math.max(enter, leave) > x - radius;
}
