import { FB, halve, rgb, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

export type BuildingKind = 'manor' | 'cellar' | 'press' | 'cottage' | 'wall' | 'chapel';

const heights = { manor: 112, cellar: 64, press: 76, cottage: 72, wall: 60, chapel: 148 };
const cache = new Map<string, Spr>();

/** Draw each building once per graphics profile. All share a 152-pixel
 * frontage and a bottom-centre anchor, including the planted verge. */
export function vineyardBuilding(kind: BuildingKind, density: 1 | 2): Spr {
  const key = kind + density;
  let result = cache.get(key);
  if (!result) {
    const target = new FB(152 * density, heights[kind] * density);
    paint(new ScaledSurface(target, density), kind);
    result = { w: target.w, h: target.h, data: target.data, density };
    result.mip = halve(result);
    result.mip.mip = halve(result.mip);
    cache.set(key, result);
  }
  return result;
}

function paint(fb: ScaledSurface, kind: BuildingKind): void {
  const ground = fb.h - 5, unit = 1 / fb.scale;
  const ink = 0x362535, deep = 0x241d2a, chestnut = 0x733e34, honey = 0xd8904c;
  const lime = 0xffe6ac, straw = 0xefbd78, adobe = 0xd39763, umber = 0xa26548;
  const leaf = 0x507036, olive = 0x87983c, sun = 0xc3c951, hedge = 0x263e32;
  const r = (x: number, y: number, w: number, h: number, color: number) => fb.rect(x, y, w, h, rgb(color));
  const poly = (color: number, ...xy: number[]) => fb.poly(xy, rgb(color));

  // Short horizontal runs keep the half-size foliage silhouettes intact.
  function oval(x: number, y: number, w: number, h: number, color: number) {
    for (let j = -h; j < h; j += unit) {
      const dx = Math.round(w * Math.sqrt(1 - ((j + unit / 2) / h) ** 2) / unit) * unit;
      r(x - dx, y + j, dx * 2, unit, color);
    }
  }

  function bush(x: number, y: number, size: number, flowers = false) {
    oval(x, y - size, size + 2, size, hedge);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]]) {
      const a = x + dx * Math.floor(size / 2);
      const b = y - size + dy * Math.floor(size / 2) + dx * (x % 3 - 1);
      const n = Math.ceil(size * .65);
      oval(a, b, n + 1, n, leaf);
      oval(a - 1, b - 1, n - 1, n - 1, olive);
      for (let i = 0; i < n; i++) {
        const u = a + i * 2 - n, v = b - n + (x + i * 5 + y) % 3;
        r(u, v, 2, 2, olive);
        r(u + 1, v - unit, 2, unit, i % 2 ? sun : olive);
        r(u, v + n - 1, 2, 1, i % 2 ? leaf : hedge);
        r(u - 1, v + n - 2, 1, unit, olive);
      }
      if (flowers) {
        r(a - 1, b, 2, 2, 0xbc3940);
        r(a - 1, b, 1, 1, 0xff9764);
      }
    }
  }

  function cypress(x: number, h: number) {
    const y = ground - h;
    r(x - 1, y + 9, 3, h - 9, ink);
    const w = Math.ceil(h / 12);
    poly(hedge, x,y, x+3,y+10, x+w,ground-18, x+w-1,ground-7,
      x,ground-4, x-w+1,ground-8, x-w,ground-21, x-2,y+7);
    for (let i = 6; i < h - 8; i += 3) {
      const a = Math.min(w - 1, Math.ceil(i / 6), Math.ceil((h - i) / 3));
      const left = x - a - (i % 2);
      r(left, y + i, a + 1, 3, 0x365735);
      r(left + 1, y + i - 1, Math.ceil(a / 2), 2, leaf);
      r(left, y + i + 1, 2, unit, i % 4 ? olive : leaf);
      r(x + a - 1, y + i, 2, 2, hedge);
    }
  }

  // Stagger the joints, chip the corners and pick out sunlit edges.
  function stone(x: number, y: number, w: number, h: number) {
    r(x, y, w, h, 0x805843);
    const shades = [0xc18d62, 0xcf9d6c, 0xb6825e, 0xd2a77a, 0xbf926a];
    for (let j = 0; j < h; j += 4) {
      for (let i = 0; i < w;) {
        const len = Math.min(w - i, i === 0 && j % 8 ? 4 : 7 + (j + i * 7) % 6);
        const size = Math.min(h - j, 4);
        r(x + i, y + j, len - unit, size - unit, shades[(i + j) % shades.length]);
        r(x + i + 1, y + j, Math.max(0, len - 3), unit, 0xe7be87);
        if (len >= 6 && size >= 3 && (i + j) % 3 === 1) r(x + i + 2, y + j + 2, 2, unit, umber);
        i += len;
      }
    }
  }

  function roof(x: number, y: number, w: number, h: number) {
    const hip = Math.min(h, Math.floor(w / 3)), eave = y + h;
    poly(chestnut, x-1,eave, x+hip-1,y, x+w-hip+1,y, x+w+1,eave);
    poly(0xc15032, x,eave-1, x+hip,y, x+w-hip,y, x+w-hip-4,eave-1);
    poly(0x923934, x+w-hip,y, x+w,eave, x+w-hip-5,eave);
    for (let j = 1; j < h; j += 3) {
      const l = x + Math.ceil(hip * (1 - j / h)), end = x + w - hip - j * .3;
      r(l, y + j, end - l, unit, 0xec8041);
      r(end + 1, y + j, j * hip / h + j * .3 - 1, unit, 0xac4c34);
      for (let a = l + 2; a < end - 2; a += 4) {
        r(a, y + j, unit, Math.min(3, h - j), 0x90352c);
        r(a + 1, y + j, 2, unit, (a + j) % 5 < 2 ? 0xe87538 : 0xffac57);
      }
    }
    r(x + hip - 1, y - 1, w - hip * 2 + 2, 2, 0x9a3f2a);
    r(x + hip, y - 1, w - hip * 2, unit, 0xffbe66);
    r(x, eave - 1, w, 3, chestnut);
    r(x, eave - 1, w, 1, 0xec7a39);
    for (let i = x + 2; i < x + w - 3; i += 4) r(i, eave, 2, unit, 0xffaf52);
    r(x + 2, eave + 2, w - 4, 1, ink);
  }

  function windowAt(x: number, y: number, h: number) {
    r(x - 5, y - 1, 11, h + 3, lime);
    r(x - 4, y, 9, h, ink);
    r(x - 3, y + 2, 7, h - 3, 0x554751);
    r(x - 2, y + 2, 2, 3, straw);
    r(x + 1, y + 2, 2, 3, honey);
    r(x, y, 1, h, chestnut);
    for (const a of [x - 8, x + 5]) {
      r(a, y, 4, h, 0x234039);
      r(a, y, 1, h, 0x55755a);
      for (let j = 1; j < h; j += 3) r(a + 1, y + j, 2, unit, 0x458069);
    }
    r(x - 6, y + h, 13, 1, lime);
    r(x - 5, y + h + 1, 12, 1, umber);
  }

  // The archivolt and its keystone frame recessed, closed timber doors.
  function arch(x: number, y: number, radius: number, bottom: number) {
    for (const [pad, col] of [[4, chestnut], [3, straw], [0, deep]]) {
      const n = radius + pad;
      oval(x, y, n, n, col);
      r(x - n, y, n * 2, bottom - y, col);
    }
    for (let k = -4; k <= 4; k++) {
      const a = k * Math.PI / 10;
      r(x + Math.round((radius + 2) * Math.sin(a)), y - Math.round((radius + 2) * Math.cos(a)), 1, 2, umber);
    }
    poly(lime, x-3,y-radius-5, x+3,y-radius-5, x+2,y-radius, x-2,y-radius);
    for (const edge of [x-radius-3, x+radius]) {
      r(edge - 1, y - 1, 5, 2, lime);
      for (let j = y + 4; j < bottom; j += 5) r(edge, j, 3, unit, umber);
    }
    for (let i = -radius + 2; i < radius - 1; i += 3) {
      const y0 = y + 2 - Math.floor(Math.sqrt((radius - 2) ** 2 - i * i));
      r(x + i, y0, Math.min(2, radius - 1 - i), bottom - y0, i < 0 ? 0x804334 : 0x613337);
      r(x + i, y0 + 1, unit, bottom - y0 - 1, i < 0 ? 0xc87540 : 0x99533a);
    }
    r(x - 1, y + 2 - radius, 2, bottom - y + radius - 2, ink);
    for (const j of [y + 3, bottom - 5]) {
      r(x - radius, j, radius - 2, 2, ink);
      r(x + 2, j, radius - 2, 2, ink);
      for (const i of [-radius+2, -4, 3, radius-3]) r(x + i, j, 1, 1, honey);
    }
    for (const i of [-3, 2]) r(x + i, y + 7, 1, 2, 0xffc15e);
  }

  function barrel(x: number, y: number) {
    oval(x, y - 8, 8, 9, ink);
    r(x - 6, y - 15, 12, 15, chestnut);
    r(x - 6, y - 14, 8, 13, 0xb66235);
    for (const i of [-5, -2, 1, 4]) r(x + i, y - 14, 1, 13, i < 0 ? honey : umber);
    for (const j of [-13,-5,-2]) {
      r(x - 7, y + j, 14, 2, 0x42353a);
      r(x - 5, y + j, 4, unit, 0xc0ad86);
    }
    oval(x, y - 15, 6, 2, 0xe0a560);
    oval(x, y - 15, 5, 1, 0x784132);
  }

  // The footprint stays narrow in depth to sit on a sloping verge.
  poly(0x443832, 1,ground+1, 16,ground-4, 126,ground-4, 150,ground+1,
    125,ground+4, 43,ground+5, 7,ground+3);
  poly(0x9e7447, 15,ground, 115,ground-3, 140,ground+1, 103,ground+3, 30,ground+3);
  r(47, ground + 1, 59, 1, 0xdcaa68);
  r(59, ground + 3, 25, 1, adobe);

  if (kind === 'manor') {
    cypress(12, 72);
    cypress(22, 86);
    cypress(139, 66);
    // Square belvedere with paired arches above the long ochre villa.
    r(84, 15, 33, 54, umber);
    r(85, 15, 24, 54, straw);
    r(86, 15, 3, 54, lime);
    r(84, 20, 33, 3, 0x984f35);
    r(83, 39, 36, 3, chestnut);
    r(83, 38, 36, 2, lime);
    for (const x of [92, 102, 113]) {
      oval(x, 30, 3, 4, ink);
      r(x - 3, 30, 6, 7, ink);
      r(x - 2, 29, 1, 7, 0x7d4a3e);
    }
    roof(80, 5, 41, 12);
    r(35, 29, 8, 24, adobe);
    r(33, 27, 12, 4, chestnut);
    r(33, 27, 12, 1, straw);
    r(29, 52, 94, 54, 0xba7950);
    r(29, 52, 82, 54, 0xf3cb8b);
    r(29, 57, 82, 4, adobe);
    r(29, 78, 82, 2, umber);
    stone(29, 98, 91, 9);
    for (const x of [29, 106]) {
      for (let j = 0; j < 9; j++) r(x, 61 + j * 5, j % 2 ? 4 : 5, 4, 0xdfa761);
    }
    for (const x of [44, 69, 94]) windowAt(x, 64, 10);
    for (const x of [44, 94]) windowAt(x, 84, 11);
    roof(23, 41, 105, 15);
    // Projecting gatehouse with a dressed-stone surround.
    r(52, 77, 35, 30, umber);
    r(52, 79, 32, 28, adobe);
    arch(68, 92, 11, ground);
    r(51, 76, 35, 2, lime);
    r(115, 64, 5, 10, chestnut);
    r(116, 65, 3, 8, ink);
    stone(113, 90, 23, 17);
    roof(110, 82, 31, 7);
    barrel(122, ground);
    cypress(25, 52);
    cypress(132, 48);
    bush(40, ground + 1, 5, true);
    bush(98, ground + 1, 6, true);
  } else if (kind === 'cellar') {
    // A cut into a grass-covered bank. The masonry wraps around the portal.
    poly(hedge, 4,ground, 13,33, 33,19, 62,10, 106,13, 133,26, 150,ground);
    poly(leaf, 8,49, 16,31, 46,14, 85,9, 114,14, 140,32, 145,53);
    for (const [x,y,n] of [[19,42,10],[34,30,9],[45,25,10],[62,21,9],[81,18,8],[100,22,10],[116,27,9],[129,35,8]]) {
      bush(x, y, n);
    }
    stone(22, 32, 109, 27);
    stone(36, 24, 82, 34);
    stone(47, 17, 58, 42);
    r(45, 16, 62, 3, chestnut);
    r(45, 15, 62, 2, straw);
    for (const x of [48, 98]) {
      r(x, 19, 7, 40, umber);
      r(x, 20, 4, 39, 0xe7b47c);
      r(x - 1, 54, 9, 5, chestnut);
    }
    arch(76, 40, 16, ground);
    for (const x of [34, 111]) {
      r(x, 34, 8, 9, chestnut);
      r(x, 34, 8, 7, deep);
      for (let i = 1; i < 8; i += 3) r(x + i, 34, 1, 7, honey);
    }
    for (const x of [25, 33, 41, 108, 116, 122]) bush(x, 27 + (x % 5), 5);
    barrel(37, ground - 2);
    barrel(49, ground);
    bush(119, ground + 1, 9, true);
    bush(130, ground + 1, 6);
  } else if (kind === 'press') {
    // Open timber shed. The hand screw, crossbeam and staved basket
    // read as one large press even at a distance.
    cypress(141, 65);
    r(15, 27, 121, 43, 0x443031);
    r(18, 30, 113, 35, 0x572f2c);
    for (let x = 20; x < 128; x += 6) r(x, 30, 1, 34, 0x704132);
    r(15, 67, 117, 4, umber);
    for (const x of [16, 48, 99, 128]) {
      r(x, 26, 7, 45, ink);
      r(x + 1, 30, 4, 40, 0x99512f);
      r(x + 1, 31, 1, 36, honey);
      r(x - 1, 67, 9, 4, adobe);
      for (const side of [-1, 1]) {
        if ((x === 16 && side < 0) || (x === 128 && side > 0)) continue;
        poly(0xa25836, x+3,45, x+3,39, x+3+side*9,28, x+3+side*14,28);
      }
    }
    r(13, 28, 124, 5, chestnut);
    r(13, 30, 124, 1, 0xbb7040);
    roof(8, 8, 135, 18);
    for (let j = 0; j < 9; j++) {
      r(73, 33 + 2*j, 7, 2, ink);
      r(73 + j % 2, 33 + 2*j, 6, 1, 0xd69555);
    }
    r(58, 40, 37, 3, 0x9f542d);
    r(58, 40, 37, 1, straw);
    r(62, 48, 29, 4, honey);
    r(60, 52, 33, 15, chestnut);
    for (let i = 61; i < 92; i += 3) r(i, 52, 2, 15, i < 82 ? honey : umber);
    for (const j of [54, 62, 66]) r(60, j, 33, 2, ink);
    barrel(28, ground - 2);
    barrel(41, ground);
    barrel(34, ground - 17);
    for (const [x,y] of [[108,57],[97,70],[117,71]]) {
      r(x, y - 10, 20, 11, ink);
      for (let i = 2; i < 19; i += 3) {
        const row = y - 10 - (i * 3) % 4;
        oval(x + i, row, 2, 2, 0x633469);
        r(x + i - 1, row - 1, 1, 1, 0xd582a0);
      }
      for (const j of [8,4]) r(x + 1, y - j, 18, 3, 0xc07b41);
      for (const i of [1,16]) r(x + i, y - 9, 2, 10, straw);
    }
  } else if (kind === 'cottage') {
    // A vine-covered pergola, squat chimney and shuttered farmhouse.
    cypress(23, 49);
    r(97, 8, 11, 23, umber);
    r(97, 8, 7, 23, 0xd9a06d);
    r(95, 6, 15, 4, chestnut);
    r(95, 6, 15, 1, honey);
    stone(44, 29, 82, 38);
    r(113, 30, 13, 37, 0x8e5840);
    r(44, 31, 69, 5, umber);
    r(117, 41, 5, 11, chestnut);
    r(118, 42, 3, 10, ink);
    r(116, 52, 7, 1, adobe);
    for (let j = 0; j < 7; j++) r(108, 34 + j * 5, j % 2 ? 6 : 4, 4, straw);
    roof(37, 15, 96, 15);
    windowAt(56, 42, 13);
    windowAt(96, 42, 13);
    arch(76, 50, 7, ground);
    for (const x of [18, 39]) {
      r(x, 35, 3, 32, ink);
      r(x, 36, 1, 31, honey);
    }
    r(14, 34, 40, 3, chestnut);
    for (const x of [17,25,33,41,49]) {
      bush(x, 37 + x % 3, 6);
      for (let j = 0; j < 3; j++) {
        const y = 35 + (x + j) % 3;
        r(x + j * 2, y, 2, 6 - j, 0x683d74);
        r(x + j * 2, y, 1, 3, 0xcd8ab4);
      }
    }
    barrel(31, ground);
    bush(53, ground + 1, 5, true);
    bush(98, ground + 1, 5, true);
    bush(122, ground, 9);
  } else if (kind === 'chapel') {
    const plaster = 0xffefc6, shade = 0xe7bd87;
    // Narrow campanile with a bronze bell silhouetted against the open arch.
    r(20, 32, 33, ground - 32, umber);
    r(20, 32, 26, ground - 32, plaster);
    r(22, 68, 22, 67, 0xf3d79e);
    for (const [x, y, w, h] of [[33,46,9,15], [49,46,2,15], [33,81,3,11], [33,113,3,11]]) {
      oval(x, y, w, w, chestnut);
      oval(x, y + 1, w, w, deep);
      r(x - w, y + 1, 2*w, h - 1, deep);
      r(x - w, y + h, 2*w, 1, adobe);
    }
    r(32, 39, 2, 6, honey);
    r(27, 42, 12, 2, umber);
    oval(33, 56, 2, 2, 0xefad4e);
    oval(33, 48, 4, 4, 0xb4662c);
    poly(0xb4662c, 29,48, 37,48, 38,52, 40,55, 26,55, 28,52);
    poly(0xf5b63f, 30,46, 34,45, 34,50, 36,53, 28,53, 30,50);
    r(31, 46, 2, 5, 0xffec8f);
    r(26, 53, 14, 2, 0xffc951);
    r(27, 54, 12, unit, 0xa4552a);
    for (const y of [34, 62, 96, 134]) {
      r(18, y, 37, 4, umber);
      r(18, y, 28, 2, lime);
      r(46, y, 9, 2, adobe);
    }
    r(35, 2, 3, 15, chestnut);
    r(30, 6, 13, 3, chestnut);
    r(35, 2, 1, 12, honey);
    r(30, 6, 12, 1, honey);
    roof(16, 15, 41, 17);
    // Tile roof over the nave, seen behind the pale gabled front.
    r(79, 83, 53, ground - 83, shade);
    r(79, 89, 53, 6, umber);
    stone(79, 135, 53, 8);
    roof(63, 67, 74, 20);
    for (const x of [109, 123]) {
      oval(x, 109, 4, 5, ink);
      r(x - 4, 109, 8, 15, ink);
      r(x - 3, 109, 2, 13, 0x517478);
      r(x + 1, 109, 2, 13, 0x8e573b);
      r(x - 4, 113, 8, 1, ink);
      r(x - 5, 124, 10, 2, lime);
    }
    r(45, 90, 55, ground - 90, plaster);
    poly(plaster, 45,90, 72,65, 100,90);
    poly(chestnut, 39,91, 72,61, 72,68, 42,94);
    poly(chestnut, 72,61, 105,91, 102,94, 72,68);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 11; j++) {
        r(70 + 3*j*side, 61 + j*2.7, 5, 3, 0xc65333);
        r(70 + 3*j*side, 61 + j*2.7, 4, unit, 0xffab5c);
      }
      const pier = side < 0 ? 45 : 95;
      r(pier, 92, 5, 51, shade);
      r(pier - 1, 91, 7, 3, adobe);
      r(pier - 1, 137, 7, 6, umber);
    }
    // Six coloured panes around the hub of the rose window.
    oval(72, 94, 12, 12, adobe);
    oval(72, 94, 10, 10, ink);
    for (const [x, y] of [[72,88],[77,91],[77,97],[72,100],[67,97],[67,91]]) {
      oval(x, y, 2, 2, y > 94 ? 0x7daeb2 : 0xe49258);
    }
    oval(72, 94, 2, 2, lime);
    arch(72, 123, 10, ground - 2);
    r(55, ground - 2, 34, 2, adobe);
    r(53, ground, 38, 1, lime);
    cypress(136, 81);
    bush(39, ground + 1, 7, true);
    bush(104, ground + 1, 6);
    bush(118, ground + 1, 4, true);
  } else {
    // A closed farm gate between stepped walls and capped piers.
    cypress(30, 47);
    cypress(121, 54);
    cypress(132, 40);
    for (const [x,y,w] of [[8,35,24],[31,29,25],[99,31,23],[121,36,23]]) {
      stone(x, y, w, ground - y);
      r(x - 1, y - 2, w + 2, 3, chestnut);
      r(x - 1, y - 2, w + 2, 1, straw);
    }
    r(54, 26, 45, 29, deep);
    for (let j = 0; j < 14; j++) {
      const x = 56 + 3*j, y = 20 + Math.floor((j - 6.5) ** 2 / 6);
      r(x, y, 3, ground - y, ink);
      r(x, y, 2, ground - y - 1, j < 7 ? 0x94452c : chestnut);
      r(x, y, 1, ground - y - 2, j < 7 ? 0xc26639 : 0xa65737);
    }
    for (const y of [31, 47]) {
      r(55, y, 43, 3, ink);
      for (let x = 58; x < 98; x += 6) r(x, y + 1, 1, 1, straw);
    }
    r(75, 20, 2, 35, ink);
    for (const x of [72, 81]) {
      oval(x, 39, 2, 3, honey);
      oval(x, 39, 1, 2, ink);
    }
    for (const x of [43, 97]) {
      stone(x, 21, 12, 34);
      r(x + 9, 21, 3, 34, umber);
      r(x - 2, 18, 16, 4, chestnut);
      r(x - 2, 17, 16, 2, lime);
      oval(x + 6, 13, 4, 4, umber);
      oval(x + 5, 12, 3, 3, straw);
      bush(x + (x < 50 ? -6 : 17), ground + 1, 7, true);
    }
    bush(19, 38, 6);
    bush(128, 40, 7);
  }

  bush(9, ground + 2, kind === 'wall' ? 7 : 5, true);
  if (kind !== 'press') bush(17, ground + 2, kind === 'cellar' ? 9 : 6);
  if (kind === 'manor' || kind === 'wall') bush(25, ground + 2, 4);
  if (kind !== 'press') bush(135, ground + 2, 5, true);
  bush(143, ground + 2, kind === 'cottage' ? 4 : 6);
  for (const x of [5, 19, 30, 108, 131, 142]) {
    r(x, ground + 2, 5, 1, leaf);
    r(x + 1, ground + 2, 2, unit, olive);
  }
}
