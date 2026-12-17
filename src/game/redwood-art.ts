import { FB, halve, mix, mul, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { cellRand } from './terrain';
import type { Seg, SprInst } from './track';

// Cache by source texture so a graphics-profile switch cannot reuse art
// from a different atlas. All variants retain the original base and width.
const variants = new WeakMap<Spr, Map<string, Spr>>();

function cached(source: Spr, key: string, draw: () => Spr): Spr {
  let group = variants.get(source);
  if (!group) variants.set(source, group = new Map());
  let result = group.get(key);
  if (!result) {
    result = draw();
    group.set(key, result);
  }
  return result;
}

/** Dissolve the horizontal bottom of the painted treeline into valley mist.
 * The two low banks wrap with the panorama and meet the land colour exactly. */
export function forestMist(source: Spr, horizon: Col): Spr {
  return cached(source, 'mist', () => {
    const {w, h, density = 1} = source, data = source.data.slice();
    for (let x = 0; x < w; x++) {
      const t = x * 2 * Math.PI / w;
      const depth = density * (21 + 5 * Math.sin(4*t) + 3 * Math.cos(9*t) + 1.5 * Math.sin(18*t));
      const light = mix(rgb(0x98aaa2), rgb(0xe4cdb0), .45 + .32 * Math.cos(3*t));
      for (let y = Math.max(0, Math.floor(h - depth)); y < h; y++) {
        const i = y*w + x;
        if (!(data[i] >>> 24)) continue;
        const u = 1 - (h - 1 - y) / depth;
        const mist = mix(light, horizon, u * u);
        data[i] = mix(data[i], mist, u * u * (3 - 2 * u));
      }
    }
    return {w, h, density, data};
  });
}

// Only change the art of existing objects on the arm that changes biome.
// Stage collision data, the opposite exit and the shared median stay intact.
export function forestExitArt(p: SprInst, s: Seg): string {
  const name = p.name, blend = s.forkLand?.blend;
  if (blend === undefined || !p.br || !p.hit) return name;
  const t = blend + .18 * (cellRand(s.i, 1820) - .5);
  if (s.theme === 2 && p.br === -1) {
    if (t > .51 && (name === 'shack' || name === 'house' || name === 'house_lit')) return 'cabin_lit';
    if (t > .56 && name === 'surfboards') return 'rock_b';
    if (t > .70 && name.startsWith('palm')) return 'pine';
  } else if (s.theme === 6 && p.br === 1) {
    if (t > .48 && name === 'vines') {
      // Three parallel vineyard rows share a segment. Keep a low timber
      // edge by the road, with scattered stones only in the two rows behind.
      const row = p.x < 2.1 ? 0 : p.x < 2.6 ? 1 : 2;
      const pick = cellRand(s.i, 1821 + row);
      if (row === 0 || pick < .61) return 'log';
      return pick < .86 ? 'point_rock_c' : 'point_rock_a';
    }
    if (t > .52 && (name === 'haybale' || name === 'barrels')) return 'rock_b';
    if (t > .57 && (name === 'olive' || name === 'cypress_tall')) return 'pine';
    if (t > .58 && name === 'winery') return 'cabin_lit';
  } else if (s.theme === 7 && t > .57 && (name === 'redwood' || name === 'pine')) {
    if (p.br < 0) return name === 'pine' || cellRand(s.i, 1825) < .26 ? 'birch' : 'lake_spruce';
    return name === 'redwood' ? 'night_pine_d' : 'night_pine';
  }
  return name;
}

type Form = 'old' | 'scar' | 'snag' | 'cool' | 'lodge';

export function forestSprite(p: SprInst, s: Seg, spr: Spr, fern?: Spr): Spr {
  const side = p.x > 0 ? s.landscape?.right : s.landscape?.left;
  const pick = cellRand(s.i, p.x > 0 ? 1831 : 1830);
  let form: Form;
  if (p.name === 'redwood') {
    if (p.hit && side?.redwood?.snag) form = 'snag';
    else if (pick < .35) form = 'old';
    else if (pick < .68) form = 'scar';
    else return spr;
  } else if (p.name === 'pine' && pick < .53) form = 'cool';
  else if (p.name === 'cabin_lit' && (!p.hit || pick < .45)) form = 'lodge';
  else return spr;
  return cached(spr, form, () => grow(spr, form, fern));
}

/** Reuse the granite silhouettes under the canopy, with lichen on the
 * upper faces. Keep the two native densities and the cutout edges intact. */
export function forestStone(spr: Spr): Spr {
  return cached(spr, 'moss', () => {
    const data = spr.data.slice(), d = spr.density ?? 1;
    for (let x = 0; x < spr.w; x++) {
      let top = -1;
      const cover = d * (2 + 5 * cellRand(Math.floor(x / (4*d)), 1835));
      for (let y = 0; y < spr.h; y++) {
        const i = y * spr.w + x, c = data[i];
        if (!(c >>> 24)) continue;
        if (top < 0) top = y;
        data[i] = y - top < cover ? mul(c, .55, .81, .38) : mul(c, .59, .70, .62);
      }
    }
    const result = {...spr, data};
    result.mip = halve(result);
    result.mip.mip = halve(result.mip);
    return result;
  });
}

function grow(spr: Spr, form: Form, fern?: Spr): Spr {
  const d = spr.density ?? 1, {w, h} = spr;
  // Extend the clear bole below the boughs on an old giant. Retain the
  // flared roots on the snag, but give it a shattered crown and exposed wood.
  const tall = form === 'old', snag = form === 'snag';
  const height = snag ? 44*d : tall ? h + 30*d : h;
  const target = new FB(w, height), fb = new ScaledSurface(target, d);
  for (let y = 0; y < height; y++) {
    let source = y;
    if (snag) source = h - Math.min(37*d, height - y);
    if (tall && y >= h - 36*d) source = h - 36*d + Math.max(0, y - (h - 6*d));
    for (let x = 0; x < w; x++) {
      let c = spr.data[source*w + x];
      if (!(c >>> 24)) continue;
      if (snag && y < (3 + 9 * cellRand(Math.floor(x / (3*d)), 1832))*d) continue;
      if (form === 'cool') c = mul(c, .78, .97, 1.22);
      else if (form === 'lodge' && y < 24*d && x < 90*d && (c >>> 24) === 255) c = mul(c, .65, .97, .91);
      else if (tall) c = mul(c, .84, .89, .93);
      else if (form === 'scar') c = mul(c, 1.06, .94, .84);
      target.data[y*w + x] = c;
    }
  }
  if (snag || tall || form === 'scar') {
    const base = height / d, dark = rgb(0x37232a), heart = rgb(0x221f23);
    const bark = rgb(0x7a3d2c), edge = rgb(0xc87b42);
    if (snag) {
      fb.poly([31,14,32,1,35,6,36,13,39,9,42,15,44,4,46,8,47,14,52,10,54,18,37,22], bark);
      fb.poly([32,4,34,8,35,13,38,10,43,17,45,7,47,16,52,12,49,18,36,18], edge);
      fb.rect(41,16,2,9,dark);
    } else if (tall) {
      fb.poly([31,base-1,36,base-14,38,base-26,42,base-33,49,base-13,53,base-1], bark);
      fb.poly([32,base-1,37,base-12,41,base-28,46,base-17,49,base-1], dark);
      fb.poly([35,base-1,41,base-20,44,base-15,47,base-1], heart);
      fb.poly([47,base-49,49,base-36,49,base-20,46,base-29], edge);
    } else {
      fb.poly([39,base-47,42,base-39,39,base-29,41,base-22,35,base-7,37,base-25,35,base-31], dark);
      fb.poly([40,base-43,40,base-37,38,base-27,37,base-31], edge);
    }
    if (fern && form !== 'scar') {
      fb.blit(fern, 21, base, .68);
      fb.blit(fern, 61, base, .88, {flip:true});
    }
  }
  const result: Spr = {w, h:height, data:target.data, density:d};
  result.mip = halve(result);
  result.mip.mip = halve(result.mip);
  return result;
}
