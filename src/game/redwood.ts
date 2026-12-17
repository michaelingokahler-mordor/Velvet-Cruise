// The road cut, its planting and the sprites all share the same world-space
// cross sections. No changes to the road generator or its random stream.
import { mix, rgb, type Col } from '../core/fb';
import { ROAD_W, SPR_S } from './config';
import { coveHeight } from './cove';
import type { LandSection } from './landscape';
import { cellRand, vnoise } from './terrain';
import type { Seg } from './track';

export interface RedwoodSection {
  ledge: number;
  split: number;
  cap: number;
  light: number;
  snag?: boolean;
}

export function carveRedwood(g: LandSection, i: number, right: boolean): void {
  const seed = right ? 1750 : 1700, p = g.points;
  // Stagger the two sides of the cutting. The outside of a bend can open
  // onto tree crowns while the inside still has a high, shaded bank.
  const spur = vnoise(i / 128, seed), shelf = vnoise(i / 29, seed + 1);
  const lip = vnoise(i / 6, seed + 2), chip = cellRand(i, seed + 3);
  const strength = .32 + .7 * spur + .22 * (shelf - .5);
  const drop = g.cutting * (1 - strength);
  g.cutting *= strength;
  p[1].h += g.cutting * (1090 * (lip - .5) + 290 * (chip - .5)) - 6500 * drop;
  p[1].x += 650 * drop + g.cutting * (1450 * shelf + 880 * lip);
  p[2].h = Math.max(p[2].h - 2400 * drop, p[1].h * (.56 + .38 * shelf));
  p[3].h *= .58 + .56 * vnoise(i / 197, seed + 4);
  p[4].h *= .45 + .62 * vnoise(i / 235, seed + 5);
  g.redwood = {
    ledge: .22 + .25 * shelf + .09 * lip + .055 * chip,
    split: .72 * vnoise(i / 10, seed + 6) + .28 * lip,
    cap: .99 - .13 * lip - .085 * chip - .08 * shelf,
    light: vnoise(i / 8, seed + 7),
  };
}

type Band = (k: number, u: number, v: number, uNext: number, vNext: number, c: Col) => void;
const basalt = rgb(0x515450), shade = rgb(0x303f40), sun = rgb(0x918675);
const moss = rgb(0x536e3c), tips = rgb(0x869657), duff = rgb(0x46432f);

/** Slanting shelves, dark seams and moss growing down from the damp rim.
 * Each end takes its contour from its own section, including across bends. */
export function redwoodFace(a: LandSection, b: LandSection, band: Band, soil: Col): void {
  const u = a.redwood!, v = b.redwood!;
  const amount = Math.min(1, (a.cutting + b.cutting) * 1.8);
  const body = mix(soil, mix(basalt, shade, .92 * u.light), amount);
  band(0, 0, 1, 0, 1, body);
  if (amount > .02) {
    const wa = Math.max(0, .49 - u.split) * .46, wb = Math.max(0, .49 - v.split) * .46;
    const seam = mix(body, shade, amount);
    if (wa + wb > 0) {
      band(0, u.ledge - wa, u.ledge, v.ledge - wb, v.ledge, seam);
      band(0, u.ledge, u.ledge + wa * .32, v.ledge, v.ledge + wb * .32, mix(body, sun, amount * .72));
    }
    const ha = Math.max(0, u.split - .36) * .45, hb = Math.max(0, v.split - .36) * .45;
    if (ha + hb > 0) {
      band(0, u.cap - ha * 1.6, u.cap, v.cap - hb * 1.6, v.cap, seam);
      band(0, u.cap - ha, u.cap, v.cap - hb, v.cap, mix(body, moss, amount * .83));
    }
  }
  band(0, u.cap, 1, v.cap, 1, mix(soil, moss, .55 + .4 * u.light));
  band(0, u.cap, Math.min(1, u.cap + .05 * u.split), v.cap, Math.min(1, v.cap + .05 * v.split), mix(soil, tips, .80));
  band(0, 0, .035 + .14 * u.light, 0, .035 + .14 * v.light, mix(soil, duff, .72));
}

type Add = (i: number, name: string, x: number, scale: number, right: boolean, flip: boolean) => void;

export function* redwoodGroves(segs: Seg[], first: number, end: number, add: Add): Generator<void> {
  // A single bear peers around the roots on the outside of the bend. The
  // trunk sits one segment nearer the camera, so it hides the hindquarters.
  const den = first + 1014;
  if (den < end) {
    segs[den].sprites.push({name:'redwood_bear', x:2.24, y:0, scale:2.08, hit:0, flip:false});
    segs[den - 1].sprites.push({name:'redwood', x:2.39, y:0, scale:3.1, hit:0, flip:false});
  }
  for (const right of [false, true]) {
    const seed = right ? 1810 : 1770;
    const bank = (i: number) => right ? segs[i].landscape!.right! : segs[i].landscape!.left;
    // Preserve each solid trunk and its width. Break up close runs with a
    // broken trunk, leaving the tall specimens to frame the clearings.
    let last = -100, count = 0;
    let nextStone = first + 60;
    for (let i = first; i < end && segs[i].fork < 0; i++) {
      if ((i - first) % 320 === 0) yield;
      for (const p of segs[i].sprites) {
        if (p.name !== 'redwood' || !p.hit || (p.x > 0) !== right) continue;
        count = i - last > 22 ? 1 : count + 1;
        if (count >= 3 + Math.floor(3 * cellRand(i - first, seed))) {
          bank(i).redwood!.snag = true;
          count = 0;
        }
        last = i;
      }
      // The base of the cut is level. Seat groups of lichen-covered blocks
      // exactly on its foot, keeping their full silhouettes off the shoulder.
      const g = bank(i);
      if (i < nextStone || g.cutting < .17 || g.plot || segs[i].gate) continue;
      const foot = g.points[0].x, key = i - first;
      const size = Math.min(2.4 + 2.1 * cellRand(key, seed + 20), (foot - 1.65 * ROAD_W) / (50 * SPR_S));
      if (size < 1.7) continue;
      const kind = cellRand(key, seed + 21);
      // Avoid facing pairs of tall pinnacles at the mouth of a cutting.
      const name = kind < .24 ? (right ? 'point_rock_a' : 'point_rock_b') :
        kind < .65 ? 'point_rock_d' : 'point_rock_c';
      segs[i].sprites.push({name, x: (right ? foot : -foot) / ROAD_W, y: 0,
        scale: size, hit: 0, flip: cellRand(key, seed + 22) < .5});
      nextStone = i + 12 + Math.floor(45 * cellRand(key, seed + 23));
    }
    // Independent clumps of saplings, giants and low ferns, punctuated by
    // gaps through to the next ridge. Leave cabin plots and the fork clear.
    for (let k = 0, i = first + (right ? 24 : 43); i < end - 65;
        i += 44 + Math.floor(68 * cellRand(k++, seed + 1))) {
      if (segs[i].fork >= 0) break;
      if (k % 18 === 0) yield;
      const rand = (n: number) => cellRand(k, seed + n);
      const forest = vnoise((i - first) / 215, seed + 2);
      const patch = forest < .24 ? 0 : 1 + Math.floor(4.4 * forest + rand(3));
      const giant = rand(4) < .41, tier = rand(5) < .55 ? 1 : 2;
      for (let j = 0; j < patch; j++) {
        const key = 9 * k + j, at = i + j * 8 + Math.floor(5 * cellRand(key, seed + 6));
        const g = bank(at);
        if (g.plot || segs[at].fork >= 0) continue;
        const old = j === 0 && giant;
        const depth = cellRand(key, seed + 7);
        const x = g.points[old ? 1 : tier].x + 650 + depth * 3250;
        add(at, old || cellRand(key, seed + 8) < .23 ? 'redwood' : 'pine', x,
          (old ? 3.65 : 1.75) + 1.40 * cellRand(key, seed + 9), right, depth > .5);
      }
      const g = bank(i), p = g.points;
      if (g.plot) continue;
      const x = p[1].x + 300 + 1900 * rand(10);
      add(i, 'fern', x, 1.75 + rand(11), right, rand(12) < .5);
      if (rand(13) > .3 && !bank(i + 5).plot) add(i + 5, 'fern', x + 730, 1.4 + rand(14), right, true);
      if (rand(15) < .45 && !bank(i + 18).plot) {
        const rock = bank(i + 18), width = 40 * SPR_S * 2.4;
        const at = rock.points[1].x + width * .65 + rand(16) * 1800;
        // A broad stone only belongs on a shelf that supports both flanks.
        const h = coveHeight(rock, at);
        if (Math.max(h - coveHeight(rock, at - width / 2), h - coveHeight(rock, at + width / 2)) < 100)
          add(i + 18, 'rock_b', at, 2.4, right, rand(17) < .5);
      }
    }
  }
}
