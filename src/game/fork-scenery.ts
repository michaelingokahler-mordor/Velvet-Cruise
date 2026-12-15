// Both exits are visible before the driver commits. Build their scenery in
// world space, independently of the planned route and the gameplay RNG.
import { mix, rgb, type Col } from '../core/fb';
import { ROAD_W } from './config';
import { coveHeight } from './cove';
import { LANDSCAPES } from './landscape';
import { cellRand, vnoise } from './terrain';
import { PROP_INFO, THEMES } from './themes';
import type { Fork, Seg } from './track';

export interface ForkArm {
  ground: Col;
  snow?: number;
  shoulder: Col;
  rumble: Col;
  asphalt: Col;
  lane: Col;
  // Inner bank, in road half-widths horizontally and world units vertically.
  foot: number;
  shelf: number;
  ridge: number;
  crest: number;
  shade: Col;
  light: Col;
}

const INLET_LENGTH = 105;

export interface ForkScenery {
  left: ForkArm;
  right: ForkArm;
  blend: number;
  edge: number;
  shore: number;
  inlet?: { br: number; width: number; node: number };
}

export function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function ground(node: number, stripe: number): Col {
  const th = THEMES[node];
  return LANDSCAPES[node]?.colors[1] ?? (stripe ? th.groundA : th.groundB);
}

function arm(s: Seg, node: number, t: number, rise: number): ForkArm {
  const src = THEMES[s.theme], dst = THEMES[node];
  const stripe = (s.i >> 3) & 1, alt = (s.i >> 2) & 1;
  const snow=s.theme===11 ? 1-t : node===11 ? t : undefined;
  // A belt of exposed stone separates the snow line from the valley below.
  const rock=snow===undefined?0:4*snow*(1-snow);
  const base=mix(ground(s.theme, stripe),ground(node,stripe),t);
  const soil=rock?mix(base,rgb(0x93929a),rock*.62):base;
  const seed = 1200 + node * 3;
  const swell = vnoise(s.i / 38, seed);
  const ridge = (1 - t) * (LANDSCAPES[s.theme]?.ridge ?? 2500) + t * (LANDSCAPES[node]?.ridge ?? 2500);
  return {
    ground: soil, snow,
    shoulder: stripe ? mix(src.sandA, dst.sandA, t) : mix(src.sandB, dst.sandB, t),
    rumble: alt ? mix(src.rumbleA, dst.rumbleA, t) : mix(src.rumbleB, dst.rumbleB, t),
    asphalt: stripe ? mix(src.asphaltA, dst.asphaltA, t) : mix(src.asphaltB, dst.asphaltB, t),
    lane: mix(src.lane, dst.lane, t),
    foot: 1.48 + .28 * vnoise(s.i / 27, seed + 1),
    shelf: rise * (170 + 320 * swell),
    ridge: 3.9 + vnoise(s.i / 53, seed + 2),
    crest: rise * (500 + (.25 + .75 * swell) * Math.min(2200, ridge * .44)),
    shade: mix(soil, rgb(0x201c33), .19),
    light: mix(soil, snow ? rgb(0xf6f5ff) : rgb(0xffedb5), snow ? .12+.32*snow : .12),
  };
}

// Special stages use dedicated terrain painters rather than LANDSCAPES.
const SPECIAL: Record<number, { trees: string[]; shrubs: string[]; stones: string[] }> = {
  0: { trees: ['palm_a', 'palm_c'], shrubs: ['bush_a', 'bush_c'], stones: ['cove_rock_a'] },
  1: { trees: ['palm_b', 'palm_g'], shrubs: ['bush_b', 'bush_f'], stones: ['bluff_rock_a'] },
  5: { trees: ['cypress'], shrubs: ['bush_a', 'grass_a'], stones: ['rock_b'] },
  10: { trees: ['neon_palm_lit'], shrubs: ['bush_f'], stones: ['rock_dark'] },
};

function plant(segs: Seg[], i: number, br: -1 | 1, inner: boolean, name: string, dist: number, size: number): void {
  const s = segs[i], land = s.forkLand!;
  const bank = br < 0 ? land.left : land.right;
  const outside = br < 0 ? s.cove ?? s.bluffs ?? s.landscape?.left : s.landscape?.right;
  const x = (inner ? -br : br) * dist;
  const y = inner ? bank.shelf : outside ? coveHeight(outside, dist * ROAD_W) : 0;
  // Stable depth order, even on segments whose original sprites share EMPTY.
  s.sprites = [...s.sprites, { name, x, y, br, hit: 0, scale: PROP_INFO[name].scale * size, flip: cellRand(i, 910) < .5 }];
}

function groves(segs: Seg[], f: Fork, br: -1 | 1, inner: boolean): void {
  const src = segs[f.start].theme, dst = br < 0 ? f.left : f.right;
  if (!inner && br > 0 && THEMES[src].side !== 'land') return; // open beach
  const lakeSide = br === (inner ? -1 : 1) && THEMES[dst].noRail;
  const seed = 1401 + 17 * dst + (inner ? 0 : 7);
  // Low planting frames the approach without hiding the two destination icons.
  if (!inner && THEMES[src].wall !== 'sound') {
    const plants = LANDSCAPES[src] ?? SPECIAL[src];
    plant(segs, f.nose - 37, br, false, plants.shrubs[0], 1.91, .88);
    plant(segs, f.nose + 18, br, false, plants.trees[0], 3.18, .95);
    plant(segs, f.nose + 25, br, false, plants.stones[0], 2.26, .92);
  }
  for (let k = 0; k < 6; k++) {
    const i = f.gate + 26 + k * 35 + Math.floor(cellRand(k, seed) * 13);
    const s = segs[i], t = s.forkLand!.blend;
    if (lakeSide && i + 8 >= f.end - INLET_LENGTH) {
      plant(segs, i, br, inner, k % 2 ? 'reeds' : 'lake_rock', s.forkLand!.shore - .14, .87);
      continue;
    }
    const node = t > cellRand(k, seed + 1) ? dst : src;
    const style = LANDSCAPES[node] ?? SPECIAL[node];
    const pick = (items: string[]) => items[Math.floor(cellRand(k, seed + 2) * items.length)];
    // The inside groups stand on the level shelf. Outside groups use the
    // existing terrain mesh. Keep large silhouettes clear of gates and signs.
    const tree = pick(style.trees);
    const wall = !inner && THEMES[src].wall === 'sound';
    const dist = inner ? 2.45 + .6 * cellRand(k, seed + 3) : wall ? 1.78 : 2.85 + cellRand(k, seed + 3);
    if (!wall && cellRand(k, seed + 4) > .27) {
      plant(segs, i, br, inner, tree, dist, .85 + .34 * cellRand(k, seed + 5));
      if (k % 3 === 1) plant(segs, i + 8, br, inner, pick(style.trees), dist + .26, .77);
    }
    plant(segs, i - 6, br, inner, pick(style.shrubs), inner ? 2.15 : 1.82, .93);
    if (k % 2 === 0) plant(segs, i + 5, br, inner, pick(style.stones), inner ? 2.32 : 1.94, .87);
  }
}

// A narrowing beach must still support the previous stage's props. Keep
// their collision coordinates and round the sand out around each group.
function shelterBeach(segs: Seg[], f: Fork): void {
  for (let i = f.start; i < f.end; i++) {
    for (const p of segs[i].sprites) {
      if (p.br !== 1 || p.x < 1.5 || p.name === 'sea_stack' || p.name.startsWith('rock_')) continue;
      const radius = 24;
      const reach = p.x + .19;
      for (let j = Math.max(i - radius, f.start); j <= Math.min(i + radius, f.end - 1); j++) {
        const land = segs[j].forkLand!;
        const len = j <= i ? radius : Math.min(radius, f.end - 1 - i);
        const weight = smooth(1 - Math.abs(j - i) / len);
        land.shore += Math.max(0, reach - land.shore) * weight;
      }
    }
  }
}

export function* dressFork(segs: Seg[], f: Fork, beach: number): Generator<void> {
  const inland = THEMES[segs[f.start].theme].side === 'land';
  const lake = inland && THEMES[f.left].noRail ? -1 : inland && THEMES[f.right].noRail ? 1 : 0;
  for (let i = f.start; i < f.end; i++) {
    if ((i - f.start) % 48 === 0) yield;
    const s = segs[i], remaining = f.end - 1 - i;
    const blend = smooth((i - f.gate) / (f.end - 1 - f.gate));
    const edge = smooth((i - f.start) / 42) * smooth(remaining / 48);
    // Keep the whole bank inside its half of the median, then flatten the
    // section exactly where the destination's terrain starts rising.
    const rise = smooth((s.fo / ROAD_W - 6) / 4) * smooth(remaining / 76);
    const bank = smooth((remaining - INLET_LENGTH) / 55);
    const left = arm(s, f.left, blend, lake < 0 ? rise * bank : rise);
    const right = arm(s, f.right, blend, rise);
    const shore = 1.14 + s.beach + (beach - s.beach) * blend;
    const land: ForkScenery = { left, right, blend, edge, shore };
    s.forkLand = land;
    // The lake lies on the right of either arrival road. Open its inlet in
    // the median from Redwood, or beyond the outside verge from Snowcap.
    if (lake && remaining <= INLET_LENGTH) {
      const open = smooth(1 - remaining / INLET_LENGTH);
      land.shore = 1.14 + beach + (1 - open) * (1.3 + .44 * vnoise(i / 28, 1472));
      land.inlet = { br: lake, width: 18 * open, node: lake < 0 ? f.left : f.right };
    }
    if (lake > 0 && s.landscape?.right) for (const point of s.landscape.right.points) point.h *= bank;
    if (s.cove) for (const point of s.cove.points) point.h *= smooth(remaining / 145);
  }
  if (!inland) {
    yield;
    shelterBeach(segs, f);
  }
  for (const br of [-1, 1] as const) {
    yield;
    groves(segs, f, br, true);
    groves(segs, f, br, false);
  }
}
