// Both exits are visible before the driver commits. Build their scenery in
// world space, independently of the planned route and the gameplay RNG.
import { mix, rgb, type Col } from '../core/fb';
import { ROAD_W, SPR_S } from './config';
import { forestExitArt } from './redwood-art';
import { fitRoadsideBase } from './roadside-contact';
import { coveHeight } from './cove';
import { LANDSCAPES } from './landscape';
import { valleyFork } from './valley';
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
  // The verge turns green before the first conifers. Road markings, the
  // adjacent exit and the shared approach keep their original blend.
  const groundT = node === 7 ? smooth((t - .05) / .75) : t;
  const base=mix(ground(s.theme, stripe),ground(node,stripe),groundT);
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
  const flip=!name.startsWith('sign_')&&cellRand(i,910)<.5;
  s.sprites = [...s.sprites, { name, x, y, br, hit: 0, scale: PROP_INFO[name].scale * size, flip }];
}

// First sharp bend of each destination whose warning reaches back into the
// fork. Offsets from the gate are shared by both approaches to that stage.
// Check these against the generated road in check-fork-signs.mjs.
const firstBends: Partial<Record<number, [offset: number, sign: 'sign_left' | 'sign_right']>> = {
  2: [288, 'sign_right'], 3: [312, 'sign_left'], 4: [313, 'sign_right'],
  6: [317, 'sign_left'], 7: [307, 'sign_left'], 8: [303, 'sign_left'],
  9: [288, 'sign_right'], 10: [313, 'sign_left'], 11: [288, 'sign_right'],
};

function forkWarnings(segs: Seg[], f: Fork, br: -1 | 1): void {
  const dst = br < 0 ? f.left : f.right;
  const bend = firstBends[dst];
  if (!bend) return;
  const [offset, sign] = bend;
  const inner = (sign === 'sign_left') === (br < 0);
  // On both vineyard exits the vine rows start just behind the shoulder.
  // Stand in front of them rather than in the timber and snow banks.
  const vineyard = segs[f.start].theme === 6;
  const distance = vineyard ? 1.5 : inner && dst !== 10 ? 2.14 : 1.75;
  for (const back of [100, 60, 20]) {
    const i = f.gate + offset - back;
    if (i < f.end) plant(segs, i, br, inner, sign, distance, vineyard ? 1.17 : 1);
  }
}

// Gaps on the left verge before the route panel opens at start - 240.
// The same position works from both lanes and all approaches to the fork.
const advanceSites: Partial<Record<number, [lead: number, x: number, scale: number]>> = {
  0: [275, 3.05, 4.4], 1: [418, 2.65, 4.8], 2: [246, 2.75, 4.4],
  3: [594, 3.35, 5], 6: [490, 3.3, 4.6], 7: [285, 3.25, 4.4],
  8: [285, 2.7, 4.4], 11: [285, 3.25, 4.4],
};

function advanceSign(segs: Seg[], f: Fork): void {
  const site = advanceSites[segs[f.start].theme];
  let i = f.start - (site?.[0] ?? 285);
  while (i >= 0 && (segs[i].cove?.plot || segs[i].bluffs?.plot || segs[i].landscape?.left.plot ||
    segs[i].gate || segs[i].tunnel)) i -= 12;
  if (i < 0) return;
  const s = segs[i], ground = s.cove ?? s.bluffs ?? s.landscape?.left;
  // Thunder Highway and Death Valley use the actual barrier setback.
  const x = site?.[1] ?? (s.highway ? s.wallOff + .82 : Math.max(3.2, s.wallOff + 1.2));
  const y = ground ? coveHeight(ground, x * ROAD_W) : 0;
  s.sprites = [...s.sprites, {name: 'fork_sign', x: -x, y, scale: site?.[2] ?? 3.2,
    flip: false, hit: 0, destinations: [f.left, f.right]}];
}

// Compose each Redwood arm in its own coordinates. Offsets run from the
// gate to the join, regardless of which road is currently being prepared.
function redwoodGroves(segs: Seg[], f: Fork, br: -1 | 1, inner: boolean): void {
  const src = segs[f.start].theme, dst = br < 0 ? f.left : f.right;
  const put = (offset: number, name: string, dist: number, size = 1) =>
    plant(segs, f.gate + offset, br, inner, name, dist, size);
  // The median has a flat shelf from 2.1 to 3.55 road half-widths.
  // On the outside keep new groups beyond the existing collision objects.
  const stand = (offset: number, tree: string, size: number, understory = 'fern') => {
    put(offset - 7, understory, inner ? 2.43 : 2.84, .92);
    put(offset, tree, inner ? 2.89 : 3.68, size);
  };
  if (dst === 7) {
    const coast = src === 2;
    if (inner) {
      stand(coast ? 32 : 46, coast ? 'palm_c' : 'olive', .84, coast ? 'bush_b' : 'bush_e');
      put(78, coast ? 'cove_rock_c' : 'cove_rock_b', 2.68, .84);
      put(94, 'bush_f', 2.46, 1.12);
      put(112, 'fern', 2.95, .88);
      stand(coast ? 162 : 141, 'pine', .77);
      stand(coast ? 201 : 185, 'redwood', 1.03);
      put(216, 'log', 2.64, .89);
    } else {
      put(32, coast ? 'bush_b' : 'bush_e', 3.12);
      put(87, 'rock_b', 3.34, .94);
      put(119, 'fern', 3.04, 1.1);
      stand(coast ? 181 : 166, 'redwood', .88);
      put(coast ? 190 : 178, 'pine', 4.42, .69);
      put(210, 'bush_f', 3.26);
    }
  } else {
    // On the summit road let the forest give way to a view of the ridge.
    if (inner) {
      stand(33, 'redwood', .89);
      put(52, 'fern', 2.53);
      put(102, 'rock_b', 2.78, .85);
      put(139, 'bush_f', 2.56);
      stand(185, 'night_pine_b', .86, 'bush_f');
      put(199, 'summit_rock_c', 2.76, .77);
    } else {
      put(26, 'log', 3.23, .79);
      stand(74, 'pine', .84);
      put(116, 'bush_f', 3.06, 1.12);
      stand(151, 'night_pine_d', .94, 'bush_a');
      put(163, 'night_pine_c', 4.11, .71);
      put(214, 'summit_rock_a', 3.34, .74);
    }
  }
}

// Viewed from the chosen road the water is always on the right. From
// Redwood that is the inner shelf, from Snowcap it is the outer hillside.
// The last reeds follow the actual bank, including its initial taper.
function lakeGroves(segs: Seg[], f: Fork, br: -1 | 1, inner: boolean): void {
  const put = (offset: number, name: string, dist: number, size = 1) =>
    plant(segs, f.gate + offset, br, inner, name, dist, size);
  const snow = br === 1;
  const waterside = inner ? br < 0 : br > 0;
  if (waterside) {
    if (snow) {
      put(42, 'snow_fir', 3.31, .88);
      put(49, 'snow_drift', 2.62);
      put(59, 'snow_pine', 2.42, 1.08);
      put(78, 'snow_rock', 3.42, 1.16);
      put(98, 'rock_b', 3.19, .8);
    } else {
      put(35, 'fern', 2.43, .92);
      put(42, 'pine', 2.89, .82);
      put(76, 'fern', 2.47);
      put(84, 'log', 2.88, .78);
      put(98, 'birch', 2.55, .97);
    }
    const bank = (offset: number, name: string, size: number) =>
      put(offset, name, segs[f.gate + offset].forkLand!.shore - .18, size);
    bank(138, 'lake_rock', 1.16);
    bank(145, 'reeds', .86);
    bank(151, 'reeds', .58);
    bank(187, 'lake_rock', .78);
    bank(206, 'reeds', .96);
    bank(211, 'reeds', .62);
  } else if (snow) {
    put(32, 'snow_drift', 2.28, .9);
    put(47, 'snow_pine', 3.13, .86);
    put(62, 'snow_fir', 2.77, .98);
    put(83, 'snow_rock', 2.66, .72);
    put(103, 'snow_fir', 2.42, 1.13);
    put(117, 'rock_b', 2.81, .89);
    put(128, 'snow_pine', 3.28, .9);
    put(150, 'lake_spruce', 3.34, 1.02);
    put(156, 'lake_rock', 2.52, .9);
    put(194, 'birch', 2.79, 1.02);
    put(206, 'birch', 3.17, .72);
    put(213, 'fern', 2.63, .8);
  } else {
    put(28, 'rock_b', 3.02);
    put(43, 'redwood', 2.38, 1.05);
    put(57, 'fern', 2.84, .92);
    put(64, 'redwood', 3.68, .91);
    put(76, 'pine', 4.11, .75);
    put(89, 'pine', 2.5, 1.03);
    put(99, 'log', 2.36, .86);
    put(122, 'bush_f', 2.84, .92);
    put(129, 'birch', 3.68, .89);
    put(142, 'birch', 4.49, .72);
    put(159, 'lake_spruce', 2.4, 1.24);
    put(168, 'birch', 2.8, .87);
    put(185, 'fern', 2.84, .92);
    put(192, 'lake_spruce', 3.68, .94);
    put(203, 'lake_rock', 2.66, .86);
  }
}

// The wash dries out on the way in. On the way out the same red rock
// gives way to bare trees and dark stone, or to the snow line on the pass.
function desertGroves(segs: Seg[], f: Fork, br: -1 | 1, inner: boolean): void {
  const dst = br < 0 ? f.left : f.right;
  const put = (offset: number, name: string, dist: number, size = 1) =>
    plant(segs, f.gate + offset, br, inner, name, dist, size);
  if (dst === 8) {
    if (inner) {
      put(38, 'grass_a', 2.56, .86);
      put(78, 'rock_b', 3.05, .86);
      put(91, 'rock_a', 2.67, .62);
      put(129, 'desert_bush', 2.83, .8);
    } else {
      put(35, 'bush_f', 3.05, .88);
      put(84, 'rock_b', 3.49, 1.1);
      put(101, 'grass_a', 2.62, .75);
      put(133, 'red_rock', 3.64, 1.09);
      put(143, 'desert_bush', 2.81, .78);
      put(180, 'saguaro', 3.26, .91);
      put(211, 'desert_bush', 2.74, .88);
    }
    return;
  }
  // Both roads from the desert start with a right bend. Keep the left
  // verge of each arm clear in front of its two warning signs.
  if (dst === 9) {
    if (inner) {
      put(39, 'desert_bush', 2.62, .85);
      put(86, 'red_rock', 2.84, .77);
      put(143, 'rock_dark', 2.67, .85);
      put(191, 'dead_tree', 2.97, .91);
    } else {
      put(-38, 'desert_bush', 2.74, .76);
      put(22, 'cactus', 2.87, .88);
      put(74, 'red_rock', 3.24, 1.34);
      put(81, 'desert_bush', 2.86, .86);
      put(111, 'rock_dark', 3.31, 1.08);
    }
  } else if (inner) {
    put(34, 'desert_bush', 2.71, .73);
    put(62, 'rock_b', 3.11, .83);
    put(113, 'snow_rock', 2.85, .86);
  } else {
    put(-52, 'desert_bush', 2.81, .82);
    put(-18, 'red_rock', 3.24, .82);
    put(42, 'bluff_rock_c', 3.45, .97);
    put(74, 'desert_bush', 2.72, .62);
    put(86, 'summit_rock_a', 3.44, 1.14);
    put(129, 'snow_drift', 2.68, .94);
    put(151, 'snow_fir', 3.92, .76);
    put(182, 'snow_rock', 2.98, 1.08);
    put(204, 'snow_pine', 3.48, .98);
    put(217, 'snow_pole', 2.06, .94);
  }
}

function groves(segs: Seg[], f: Fork, br: -1 | 1, inner: boolean): void {
  const src = segs[f.start].theme, dst = br < 0 ? f.left : f.right;
  if (!inner && br > 0 && THEMES[src].side !== 'land') return; // open beach
  const seed = 1401 + 17 * dst + (inner ? 0 : 7);
  if (src === 8 || dst === 8) return desertGroves(segs, f, br, inner);
  if(src===11&&dst===12){
    // The timberline ends earlier on the dry side of the pass.
    const put=(d:number,name:string,x:number,scale:number)=>plant(segs,f.gate+d,br,inner,name,x,scale);
    if(inner){
      put(47,'snow_rock',2.45,.95);
      put(90,'snow_pine',2.84,.85);
      put(130,'rock_b',2.72,.8);
      put(172,'desert_bush',2.3,.86);
      put(204,'red_rock',2.42,.97);
    }else{
      put(23,'snow_fir',3.3,1.05);
      put(55,'snow_rock',3.05,.82);
      put(91,'barrels',2.6,.98);
      put(125,'dead_tree',3.22,.91);
      put(164,'wagon',3.15,1.33);
      put(185,'haybale',2.85,1.1);
      put(217,'cactus',3.04,.95);
    }
    return;
  }
  if(src===9) {
    const put=(d:number,name:string,x:number,scale:number)=>plant(segs,f.gate+d,br,inner,name,x,scale);
    if(dst===10) {
      if(inner){
        put(39,'desert_bush',2.64,.95);
        put(92,'rock_dark',2.94,.97);
        put(124,'city_lamp_lit',2.65,.85);
        put(166,'city_lamp_lit',2.58,.95);
      }else{
        put(21,'rock_dark',3.42,.97);
        // The repair shop leads into a lit city marker. Keep it on the
        // left verge even while the other branch is the planned route.
        const s=segs[f.end-25],dist=4.8;
        s.neonSite={kind:'welcome',x:-dist,y:coveHeight(s.landscape!.left,dist*ROAD_W),br,scale:4.25};
        put(67,'city_lamp_lit',2.98,.83);
        put(224,'city_lamp_lit',2.57,.96);
      }
    }else if(inner) {
      put(30,'rock_dark',2.76,.85);
      put(96,'desert_bush',2.56,.86);
      put(142,'red_rock',2.82,.97);
      put(182,'desert_bush',2.75,.91);
      put(206,'hitch_rail',2.42,.98);
    }else{
      put(29,'desert_bush',2.9,.9);
      put(48,'red_rock',3.29,.89);
      put(165,'mine_cart',2.91,1.21);
      put(180,'barrels',3.36,.91);
      put(216,'saguaro',3.29,.89);
    }
    return;
  }
  // Low planting frames the approach without hiding the two destination icons.
  if (!inner && THEMES[src].wall !== 'sound') {
    const plants = LANDSCAPES[src] ?? SPECIAL[src];
    if (src === 7 && br > 0) {
      plant(segs, f.nose - 29, br, false, 'bush_f', 2.35, .91);
      plant(segs, f.nose + 9, br, false, 'log', 2.85, .87);
    } else {
      plant(segs, f.nose - 37, br, false, plants.shrubs[0], 1.91, .88);
      plant(segs, f.nose + 18, br, false, plants.trees[0], 3.18, .95);
      plant(segs, f.nose + 25, br, false, plants.stones[0], 2.26, .92);
    }
  }
  if (dst === 13) return lakeGroves(segs, f, br, inner);
  if (src === 7 || dst === 7) return redwoodGroves(segs, f, br, inner);
  // The harbour approach picks up street lighting before the last palms
  // disappear. After the highway split leave the median low and plant the
  // two outer shoulders according to their respective destinations.
  if(dst===5){
    if(inner){
      plant(segs,f.gate+85,br,true,'bush_c',2.52,1.08);
      plant(segs,f.gate+132,br,true,'hwy_lamp_lit',2.73,.91);
      plant(segs,f.gate+178,br,true,'bush_f',2.46,1.1);
      plant(segs,f.gate+207,br,true,'hwy_lamp_lit',2.7,.94);
    }else{
      plant(segs,f.gate+72,br,false,'palm_c',3.24,.93);
      plant(segs,f.gate+131,br,false,'bush_b',2.94,1.12);
      for(const d of [158,194,222])plant(segs,f.gate+d,br,false,'hwy_lamp_lit',2.81,.94);
    }
    return;
  }
  if(src===5&&!inner){
    const verge=(d:number,name:string,x:number,scale:number)=>plant(segs,f.gate+d,br,false,name,x,scale);
    verge(29,'bush_f',2.93,1.1);
    verge(83,'bush_c',3.23,1.15);verge(113,'olive',3.51,.91);
    verge(151,'cypress_tall',3.62,.93);verge(160,'cypress_tall',3.13,.77);
    verge(196,'olive',3.14,1.12);
    return;
  }
  for (let k = 0; k < 6; k++) {
    const i = f.gate + 26 + k * 35 + Math.floor(cellRand(k, seed) * 13);
    const s = segs[i], t = s.forkLand!.blend;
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
    if (lake && s.sprites.length) {
      // Discard the route-dependent centre scatter. The predecessor's
      // roadside trees thin before the first birches and the waterline.
      const offset = i - f.gate;
      s.sprites = s.sprites.filter(p => p.br !== 0 && (p.br !== lake ||
        offset < 36 || (p.name === 'snow_pole' && offset < 103)));
    }
    // Replace the highway median scatter with the two arm-specific
    // verges. End the lamps earlier on the dry side and before the bend.
    if (f.left === 8 && s.sprites.length) {
      s.sprites = s.sprites.filter(p =>
        (p.name !== 'bush_a' && p.name !== 'hwy_lamp_lit') ||
        (p.br === -1 && i < f.gate + 72) || (p.br === 1 && i < f.gate + 175));
    }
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
    // The cabin inherits the old frontage's drawing width, but its foundation
    // is narrower and off centre. Use the same variant as the renderer.
    if (s.theme === 2 || s.theme === 6) for (const p of s.sprites) {
      if (!p.hit || forestExitArt(p,s) !== 'cabin_lit') continue;
      const width = p.name === 'winery' ? 2 * PROP_INFO.winery.hit * ROAD_W / (p.scale * SPR_S)
        : p.name === 'shack' ? 104 : 96;
      fitRoadsideBase(p, 'cabin_lit', width / 104);
    }
    // The lake lies on the right of either arrival road. Open its inlet in
    // the median from Redwood, or beyond the outside verge from Snowcap.
    if (lake && remaining <= INLET_LENGTH) {
      const open = smooth(1 - remaining / INLET_LENGTH);
      land.shore = 1.14 + beach + (1 - open) * (1.3 + .44 * vnoise(i / 28, 1472)) +
        .56 * Math.sin(remaining / 13) * open * (1 - open) * 4;
      land.inlet = { br: lake, width: 21 * open, node: lake < 0 ? f.left : f.right };
    }
    if (lake > 0 && s.landscape?.right) for (const point of s.landscape.right.points) point.h *= bank;
    if (s.cove) for (const point of s.cove.points) point.h *= smooth(remaining / 145);
  }
  if (!inland) {
    yield;
    shelterBeach(segs, f);
  }
  if(f.left===9||f.left===10){
    yield;
    valleyFork(segs,f);
  }
  if (lake) {
    // Both advance signs sit before the choice panel opens. Keep low
    // ground cover, but open the sightline across the last left bend.
    for (let i = f.start - 425; i < f.start - 268; i++) {
      const s = segs[i];
      s.sprites = s.sprites.filter(p => p.x >= 0 || p.name.startsWith('sign_') ||
        p.name === 'fern' || p.name === 'snow_drift' || (p.name === 'snow_pole' && i < f.start - 378));
      // When the cabin is cleared for the advance sign, do not draw an
      // empty paved forecourt on the snow in front of it.
      const verge = s.landscape?.left;
      if (verge?.plot && verge.plot.houseSegment >= f.start - 425 && verge.plot.houseSegment < f.start - 268) {
        verge.plot = undefined;
        verge.plotBand = undefined;
      }
      // The three chevrons opposite the board can otherwise have a trunk
      // or a snow marker directly in front of them on some approach routes.
      if (s.sprites.some(p => p.name === 'sign_left')) {
        for (let j = i - 13; j <= i + 3; j++) {
          segs[j].sprites = segs[j].sprites.filter(p => p.x < 0 || p.x > 3 ||
            p.name === 'sign_left' || p.name === 'fern' || p.name === 'snow_drift');
        }
      }
    }
    yield;
  }
  if(f.left===12){
    for(let i=f.gate+12;i<f.end;i++){
      const s=segs[i];
      s.sprites=s.sprites.filter(p=>p.br!==-1||(p.name==='snow_pole'&&i<f.gate+103));
    }
    yield;
  }
  for (const br of [-1, 1] as const) {
    yield;
    groves(segs, f, br, true);
    groves(segs, f, br, false);
    forkWarnings(segs, f, br);
  }
  advanceSign(segs, f);
}
