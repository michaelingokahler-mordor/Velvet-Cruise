// Starlight Summit. Shape the two shoulders independently, keeping the
// road, the wall limits and the gameplay generator's random stream intact.
import { mix, rgb, type Col } from '../core/fb';
import { ROAD_W, SPR_S } from './config';
import { coveHeight } from './cove';
import { cellRand, vnoise } from './terrain';
import type { LandSection, LandscapeStyle } from './landscape';
import type { Seg } from './track';

export interface SummitSection {
  crag: number;
  ledge: number;
  light: number;
  fissure: number;
  approach: boolean;
}

function ease(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

// Each spur faces an open valley. The last bend opens onto the observatory
// terrace, with the original painted mountains visible above the grounds.
export function carveSummit(g: LandSection, i: number, length: number, right: boolean): void {
  const p = g.points, z = i / length, remaining = length - i;
  const seed = right ? 1490 : 1400;
  const spur = (at: number, radius: number) => ease(1 - Math.abs(z - at) / radius);
  const crag = right
    ? Math.max(spur(.14, .09), spur(.48, .075), spur(.78, .09))
    : Math.max(spur(.065, .054), spur(.35, .10), spur(.59, .08), spur(.875, .072));
  const valley = ease((vnoise(i / 375, seed) - .32) * 2.8);
  const terrace = ease((360 - remaining) / 135);
  // Straight edges between world-space knots give the granite a broken
  // silhouette without the contour swimming when the camera moves.
  const edge = (step: number, key: number) => {
    const u = i / step, j = Math.floor(u);
    return cellRand(j, seed + key) * (1 - (u - j)) + cellRand(j + 1, seed + key) * (u - j);
  };
  const crest = edge(27, 1), seam = edge(7, 2), fissure = edge(3, 4);
  const relief = (.36 + .64 * valley) * (1 - .8 * terrace);
  p[1].h = p[1].h * (1 - terrace) + terrace * (right ? 770 : 920);
  p[2].h *= .54 + .46 * relief;
  p[2].x -= 1800 * crag;
  p[3].x += (p[0].x + 16200 - p[3].x) * terrace;
  p[4].x += 1700 * terrace;
  p[3].h = p[3].h * relief + crag * (1630 + 1870 * crest + 1150 * seam + 460 * fissure);
  p[4].h = p[4].h * relief * (.81 + .35 * crest) + crag * 2100;
  p[5].h *= relief;
  g.summit = {crag, ledge: .23 + .29 * crest + .24 * seam, light: edge(9, 3), fissure, approach: remaining < 315 && remaining > 0};
}

type Band = (k: number, u0: number, u1: number, v0: number, v1: number, c: Col) => void;
const granite = rgb(0x293655), shadow = rgb(0x16213e), moon = rgb(0x8398c8), rim = rgb(0x6276a5);

/** Retaining wall below the station. The warm lights sit in the stone
 * uprights, clear of the race track and of the chequered finish banner. */
export function stationTerrace(d: number, band: Band): void {
  const pillar = d % 6 === 0;
  band(0, .06, .95, .06, .95, pillar ? rim : granite);
  band(0, .12, .23, .12, .23, shadow);
  band(0, .86, 1, .86, 1, moon);
  if (pillar) band(0, .63, .8, .63, .8, rgb(0xffcf83));
  if (d >= -5 && d < 5) {
    // Fan the stair out slightly towards the foot of the hill.
    const top = (v: number) => Math.min(1, (5 - Math.abs(v)) * .64);
    const a = top(d), b = top(d + 1);
    band(0, 0, a, 0, b, rgb(0x465274));
    for (let j = 0; j < 5; j++) {
      const t = j / 5;
      band(0, Math.min(t, a), Math.min(t + .06, a), Math.min(t, b), Math.min(t + .06, b), rim);
    }
  }
}

/** Recessed strata and broken, moonlit lips on the steep middle face. */
export function summitFace(a: SummitSection, b: SummitSection, band: Band, base: Col): void {
  const amount = Math.max(a.crag, b.crag);
  const body = mix(base, mix(granite, shadow, .44 * a.fissure), amount);
  band(2, 0, 1, 0, 1, body);
  const lo = a.ledge, hi = b.ledge;
  const da = Math.max(0, .6 - a.light) * .44, db = Math.max(0, .6 - b.light) * .44;
  if (da + db > 0) {
    band(2, lo - da, lo, hi - db, hi, mix(body, shadow, amount));
    band(2, lo, lo + da * .3, hi, hi + db * .3, mix(body, rim, amount * .8));
  }
  const wa = Math.max(0, a.light + .45 * a.fissure - .52);
  const wb = Math.max(0, b.light + .45 * b.fissure - .52);
  if (wa + wb > 0) {
    band(2, 1 - wa * .72, 1, 1 - wb * .72, 1, mix(body, rim, amount * .64));
    band(2, 1 - wa * .25, 1, 1 - wb * .25, 1, mix(body, moon, amount * .86));
  }
}

type Add = (i: number, name: string, x: number, scale: number, right: boolean, flip: boolean) => void;

// Sizes in logical atlas pixels, shared by Classic and Plus.
const rockSizes: Record<string, [number, number]> = {
  summit_rock_a: [92, 49], summit_rock_b: [60, 74],
  summit_rock_c: [80, 41], summit_rock_d: [100, 59],
};

/** Seat the exposed skyline rocks after the ground and all plots are final.
 * Signed distances from the stage start keep the sites on the same side of
 * the same bend regardless of the route into the pass. */
export function seatSummitRocks(segs: Seg[], first: number, end: number): void {
  // The ledge at 4805 also exposes the stone immediately behind it at 4813.
  for (const site of [-2639, -4737, -4805, -4813, -4827, 5291, -5367, 5467]) {
    const i = first + Math.abs(site);
    if (i >= end) continue;
    const s = segs[i], g = site < 0 ? s.landscape?.left : s.landscape?.right;
    const rock = s.sprites.find(p => p.hit === 0 && p.x * site > 0 && rockSizes[p.name]);
    if (!rock || !g) continue;
    const [w, h] = rockSizes[rock.name], unit = SPR_S * rock.scale;
    const width = w * unit, height = h * unit;
    // On the steepest face, move onto the lower shelf before embedding the foot.
    if (site === -4737) rock.x += .2 * width / ROAD_W;
    const x = Math.abs(rock.x) * ROAD_W, halfFoot = .42 * width;
    const centre = coveHeight(g, x);
    const support = Math.min(centre, coveHeight(g, x - halfFoot), coveHeight(g, x + halfFoot));
    // Allow for the irregular bottom contour. Keep the crown visible even
    // where the foreground slope already hides much of the uphill flank.
    rock.y = Math.max(centre - .32 * height, support - .10 * height);
  }
}

/** Separate runs of old pines, young trees and scree, with a different
 * start, spacing and tree line on each side. Leave the science sites open. */
export function* summitGroves(segs: Seg[], first: number, end: number, goal: number, style: LandscapeStyle, add: Add): Generator<void> {
  // Keep the shared fork arms on their original palette.
  const trees = [...style.trees, 'night_pine_e'];
  const stones = [...style.stones, 'summit_rock_b', 'summit_rock_d'];
  for (const right of [false, true]) {
    const seed = right ? 1460 : 1430;
    for (let k = 0, i = first + (right ? 122 : 87); i < end - 90; k++, i += 39 + Math.floor(52 * cellRand(k, seed))) {
      if (k % 24 === 0) yield;
      const g = right ? segs[i].landscape!.right! : segs[i].landscape!.left;
      const { crag } = g.summit!;
      const site = (i - first) / (goal - first);
      if ((i > goal - 330 && i < goal + 70) || Math.abs(site - (right ? .665 : .26)) < .018) continue;
      const rand = (slot: number) => cellRand(k, seed + slot);
      const patch = vnoise((i - first) / 235, seed + 1);
      const x = g.points[1].x + 1250 + 2900 * rand(2);
      const stone = (n: number) => stones[Math.floor(rand(n) * stones.length)];
      if (crag > .24 || rand(3) < .42) {
        add(i, stone(4), x, 2.2 + 2.6 * rand(5), right, rand(6) > .5);
        if (crag > .24) {
          add(i + 8, stone(7), x + 2240, 3.4 + 2.2 * rand(8), right, false);
          add(i + 22, stone(18), g.points[2].x, 4.7 + 2 * rand(19), right, rand(20) > .5);
        }
      }
      if (patch < .24 || crag > .72) continue;
      const count = 1 + Math.floor(3.8 * patch + rand(9));
      const band = rand(10) < .5 ? 2 : 3;
      for (let j = 0; j < count; j++) {
        const key = 5 * k + j;
        const tree = trees[Math.floor(cellRand(key, seed + 11) * trees.length)];
        const depth = cellRand(key, seed + 12);
        const at = i + j * 9 + Math.floor(5 * cellRand(key, seed + 13));
        const middle = j > 0 || rand(14) > .45;
        add(at, tree, middle ? g.points[band].x + depth * 3250 : x,
          (middle ? 3.2 : 2) + 1.9 * cellRand(key, seed + 15), right, depth > .5);
      }
      if (rand(16) > .34) add(i - 6, 'bush_f', x - 350, 1.8 + rand(17), right, false);
    }
  }
}
