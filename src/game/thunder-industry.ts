import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

export type IndustrialSite = 'switchyard' | 'turbineHall' | 'depot' | 'towTruck';

const sizes = { switchyard: [220, 116], turbineHall: [200, 116], depot: [180, 88], towTruck: [120, 58] };
const cache = new Map<string, Spr>();

/** One cutout per site and graphics profile. The wet sill touches the anchor. */
export function industrialSite(kind: IndustrialSite, density: 1 | 2): Spr {
  const key = kind + density;
  let sprite = cache.get(key);
  if (!sprite) {
    const [w, h] = sizes[kind], target = new FB(w * density, h * density);
    paint(new ScaledSurface(target, density), kind);
    sprite = { w: target.w, h: target.h, data: target.data, density };
    sprite.mip = halve(sprite);
    sprite.mip.mip = halve(sprite.mip);
    cache.set(key, sprite);
  }
  return sprite;
}

// Use the framebuffer's emission bit for lamp glass, never for the reflected light.
const lit = (hex: number): Col => (rgb(hex) & 0xfeffffff) >>> 0;
const [ink, shade, blue, steel, zinc, mist, frost] =
  [0x1b2033, 0x303d55, 0x485c75, 0x627d97, 0x8faabe, 0xb9cbd3, 0xe9f3ee].map(rgb);
const [rust, oxide, clay, copper, gold, lemon] =
  [0x733e3e, 0x9a5341, 0xbe6842, 0xe68c46, 0xffb534, 0xffdf74].map(rgb);
const [amber, bulb, ruby] = [0xffae35, 0xffef9c, 0xff463d].map(lit);

function paint(fb: ScaledSurface, kind: IndustrialSite): void {
  const d = fb.scale, unit = 1 / d;
  const r = (x: number, y: number, w: number, h: number, c: Col) => fb.rect(x, y, w, h, c);
  const poly = (c: Col, ...xy: number[]) => fb.poly(xy, c);

  // Rasterise diagonals at the native density so Plus can carry fine cables.
  function line(x: number, y: number, x1: number, y1: number, c: Col, w = 1) {
    const dx = x1 - x, dy = y1 - y;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * d));
    for (let i = 0; i <= steps; i++) r(x + dx*i/steps, y + dy*i/steps, w, w, c);
  }

  function disc(x: number, y: number, radius: number, color: Col) {
    for (let j = -radius; j < radius; j += unit) {
      const dx = Math.round(Math.sqrt(radius ** 2 - (j + unit/2) ** 2) * d) / d;
      r(x - dx, y + j, 2*dx, unit, color);
    }
  }

  function wire(x0: number, y0: number, x1: number, y1: number, sag: number) {
    const span = x1 - x0;
    for (let i = 0; i <= span * d; i++) {
      const t = i / (span * d), y = y0 + (y1-y0)*t + 4*t*(1-t)*sag;
      r(x0 + i*unit, y, unit, 1 + unit, ink);
      if (i < span*d*.4 || i > span*d*.82) r(x0 + i*unit, y, unit, unit, zinc);
    }
  }

  function lamp(x: number, y: number, red = false) {
    r(x - 3, y + 2, 6, 2, ink);
    r(x - 2, y - 1, 4, 4, red ? rust : clay);
    r(x - 2, y, 4, 2, red ? ruby : amber);
    r(x - 1, y - 1, 2, 2, red ? lit(0xff9a78) : bulb);
  }

  function sill(x: number, w: number) {
    const y = fb.h - 7;
    r(x, y, w, 6, shade);
    r(x + 2, y, w - 4, 2, zinc);
    r(x + 2, y + 2, w - 4, 2, steel);
    r(x + 5, y + 5, w - 10, 2, ink);
    for (let i = 9; i < w - 8; i += 23) {
      r(x + i, y, 1, 4, blue);
      r(x + i + 2, y, 6, unit, frost);
      r(x + i + 7, y + 3, 5, unit, zinc);
    }
  }

  function pipe(x: number, y: number, w: number, h: number) {
    r(x, y, w, h, shade);
    r(x, y, Math.min(3,w), h, zinc);
    r(x, y, 1, h, mist);
    for (let j = y + 4; j < y + h - 2; j += 12) {
      r(x - 1, j, w + 2, 2, blue);
      r(x - 1, j, w, unit, frost);
    }
  }

  // Cool skylight shares the dark glazing with pools of sodium light.
  function glazing(x: number, y: number, w: number, h: number, warm: boolean) {
    r(x - 1, y - 1, w + 2, h + 3, ink);
    for (let j = 0; j < h; j += 5) for (let i = 0; i < w; i += 5) {
      const k = (x + i*3 + j*7) % 13, a = Math.min(4, w-i), b = Math.min(4, h-j);
      const sun = warm && k > 1;
      r(x+i, y+j, a, b, sun ? k > 7 ? lit(0xffbc68) : lit(0xdf8542) : k < 5 ? blue : steel);
      r(x+i, y+j, a, unit, sun ? bulb : zinc);
      if (d === 2) r(x+i, y+j+.5, .5, b-.5, sun ? copper : mist);
    }
    r(x - 2, y + h + 1, w + 4, 1, zinc);
  }

  if (kind === 'switchyard') {
    function bushing(x: number, y: number, count: number) {
      r(x - 2, y - 1, 4, count*3 + 3, shade);
      r(x - 1, y - 3, 2, 4, copper);
      for (let j = 0; j < count; j++) {
        r(x - 4, y + j*3, 8, 2, blue);
        r(x - 4, y + j*3, 7, 1, mist);
        r(x - 3, y + j*3, 3, unit, frost);
      }
    }

    function gantry(left: number, right: number, top: number) {
      for (const x of [left, right]) {
        r(x - 6, 104, 13, 6, blue);
        r(x - 6, 104, 13, 1, mist);
        r(x, top - 15, 2, 16, steel);
        r(x, top - 15, 1, 9, mist);
        for (let j = top + 8; j < 99; j += 10) {
          line(x-4, j, x+4, j+9, zinc);
          line(x+4, j, x-4, j+9, blue);
        }
        for (const k of [x - 5, x + 3]) {
          r(k, top - 2, 3, 106 - top, shade);
          r(k, top - 2, 1, 106 - top, zinc);
        }
      }
      r(left - 8, top, right - left + 17, 3, shade);
      r(left - 8, top, right - left + 17, 1, mist);
      for (let x = left - 6; x < right + 3; x += 12) {
        line(x, top+2, x+6, top+8, steel, 1 + unit);
        line(x+6, top+8, x+12, top+2, zinc);
      }
      r(left - 8, top+8, right - left + 17, 3, shade);
      r(left - 8, top+8, right - left + 17, 1, zinc);
    }

    gantry(148, 204, 35);
    gantry(15, 126, 18);
    // Three suspended porcelain strings feed the transformer bushings.
    for (const [x, end, sag] of [[33,52,5], [67,76,3], [97,103,2]]) {
      bushing(x, 30, 3);
      wire(x, 39, end, 45, sag);
      bushing(end, 48, 5);
    }
    wire(97, 39, 155, 49, 12);
    wire(155, 49, 191, 49, 6);
    // Blade disconnectors and their common steel rack.
    for (const x of [145, 171, 197]) {
      r(x-1, 80, 4, 29, shade);
      r(x-1, 80, 1, 28, mist);
      line(x, 92, x+8, 82, zinc);
      line(x-7, 67, x-7, 60, steel, 2);
      line(x+8, 61, x+8, 66, zinc, 2);
      for (const i of [x-7,x+8]) {
        bushing(i, 68, 4);
        r(i - 3, 64, 6, 3, oxide);
        r(i - 2, 64, 4, 1, lemon);
      }
      const closed = x === 171;
      line(x-7, 65, x+(closed ? 8 : 4), closed ? 65 : 55, ink, 3);
      line(x-7, 64, x+(closed ? 8 : 4), closed ? 64 : 54, mist, 2);
    }
    for (const x of [153,179]) wire(x, 61, x+11, 61, 2);
    for (const x of [155,191]) {
      bushing(x, 47, 2);
      line(x, 53, x, 61, steel, 2);
    }
    r(134, 80, 78, 4, shade);
    r(134, 80, 78, 1, mist);
    for (const x of [140,166,192]) {
      r(x, 90, 14, 14, blue);
      r(x, 90, 11, 12, steel);
      r(x, 90, 14, 1, mist);
      r(x+2, 93, 5, 2, ink);
      r(x+2, 93, 2, 1, amber);
      for (let j = 97; j < 102; j += 2) r(x+2, j, 6, unit, shade);
      line(x+6, 90, x+6, 84, blue, 2);
    }

    // Oil reservoir, recessed gauge, radiators and the return pipes.
    r(35, 64, 83, 44, shade);
    r(36, 64, 74, 40, steel);
    r(32, 63, 88, 4, blue);
    r(32, 63, 88, 1, mist);
    r(34, 106, 88, 3, ink);
    for (const x of [40, 85]) {
      r(x, 70, 24, 33, ink);
      for (let i = 0; i < 8; i++) {
        const a = x + i*3;
        r(a, 71, 2, 30, blue);
        r(a, 71, 1, 29, zinc);
        r(a, 71, 2, unit, frost);
      }
      for (const j of [76, 96]) r(x, j, 24, 1, steel);
    }
    pipe(113, 56, 5, 46);
    r(74, 55, 43, 7, shade);
    r(73, 55, 43, 5, steel);
    r(75, 55, 39, 1, mist);
    for (const x of [78, 107]) r(x, 55, 2, 7, blue);
    disc(74, 76, 6, shade);
    disc(74, 76, 4, mist);
    line(74, 76, 76, 73, ink);
    poly(gold, 74,85, 81,97, 67,97);
    line(75, 89, 72, 92, ink);
    line(72, 92, 75, 92, ink);
    line(75, 92, 73, 95, ink);
    r(9, 86, 21, 23, shade);
    r(10, 87, 16, 20, steel);
    r(8, 85, 23, 2, mist);
    for (let y = 90; y < 97; y += 2) r(13, y, 10, 1, shade);
    r(13, 101, 2, 2, lit(0x87edb1));
    r(18, 101, 2, 2, ruby);

    // Sodium service lamp washes only the near corner of the transformer.
    r(30, 55, 3, 54, shade);
    r(31, 55, 1, 53, zinc);
    r(30, 54, 13, 2, steel);
    r(36, 55, 9, 4, rust);
    r(36, 57, 9, 2, amber);
    r(38, 57, 5, 2, bulb);
    r(33, 63, 16, 1, lemon);
    poly(oxide, 35,64, 46,64, 51,67, 35,67);
    poly(copper, 36,64, 42,64, 46,66, 36,66);
    r(35, 67, 13, 1, gold);
    r(36, 67, 2, 26, copper);
    for (const x of [40,43,46]) r(x, 71, 1, 19 - (x-40)*2, gold);
    sill(3, 214);
    r(26, 109, 19, 1, gold);
    r(30, 112, 7, unit, copper);
  } else if (kind === 'turbineHall') {
    // Tapered brick stacks have distinct heights and aircraft warning lamps.
    for (const [x, y] of [[132,8], [164,24]]) {
      poly(rust, x-6,y, x+6,y, x+10,84, x-10,84);
      poly(oxide, x-5,y, x+2,y, x+3,84, x-9,84);
      poly(clay, x-5,y, x-3,y, x-5,84, x-9,84);
      for (let j = y + 4; j < 66; j += 4) {
        r(x - 5, j, 9 + (j-y)/20, unit, rust);
        r(x - 4, j + 1, 2, unit, copper);
      }
      for (const j of [y+8,y+18]) {
        r(x-6, j, 12, 4, steel);
        r(x-6, j, 8, 4, mist);
        r(x-6, j+4, 12, 1, rust);
      }
      r(x-8, y, 16, 4, shade);
      r(x-7, y, 14, 1, steel);
      lamp(x, y-4, true);
    }
    // Lantern roof and a rain-silvered maintenance rail.
    r(70, 42, 44, 18, oxide);
    glazing(74, 46, 36, 7, true);
    r(67, 41, 50, 4, shade);
    r(67, 41, 50, 1, zinc);
    r(70, 31, 43, 1, zinc);
    for (let x = 70; x < 115; x += 7) r(x, 31, 1, 10, blue);
    pipe(183, 51, 8, 54);
    r(173, 50, 17, 4, steel);
    r(173, 50, 17, 1, mist);
    // Warm old brick, tall steel-framed panes and dark rain streaks.
    r(7, 61, 175, 48, rust);
    r(8, 66, 171, 40, oxide);
    for (let y = 68; y < 106; y += 3) {
      for (let x = 9 + (y%2)*5; x < 172; x += 11) {
        if ((x + y) % 4) r(x, y, 6, unit, (x+y)%3 ? rust : clay);
      }
    }
    poly(blue, 40,56, 170,56, 184,64, 40,64);
    r(41, 55, 129, 2, steel);
    r(52, 63, 132, 4, shade);
    r(52, 63, 132, 1, mist);
    for (let j = 0; j < 5; j++) {
      const x = 64 + 23*j;
      r(x - 3, 67, 4, 42, rust);
      r(x - 3, 67, 1, 40, clay);
      glazing(x + 2, 72, 15, 20, j !== 2);
      glazing(x + 2, 97, 15, 6, false);
    }
    pipe(153, 66, 4, 43);
    r(58, 105, 124, 4, blue);
    // The projecting gable contains one broad arched engine-room window.
    r(8, 55, 51, 54, oxide);
    poly(oxide, 8,56, 33,38, 59,56);
    line(4, 56, 33, 36, ink, 4);
    line(33, 36, 62, 56, ink, 4);
    line(4, 55, 33, 35, zinc, 2);
    line(33, 35, 62, 55, steel, 2);
    for (const x of [8, 53]) {
      r(x, 59, 6, 50, rust);
      r(x, 59, 2, 49, clay);
    }
    disc(34, 50, 5, rust);
    disc(34, 50, 4, ink);
    for (const y of [48,50,52]) r(31, y, 6, unit, steel);
    disc(34, 73, 17, rust);
    disc(34, 73, 15, shade);
    for (let i = -2; i <= 2; i++) {
      const y = 60 + i*i*2;
      glazing(32 + 6*i, y, 4, 31 - (y-60), true);
    }
    r(15, 92, 38, 3, shade);
    r(20, 95, 27, 14, ink);
    r(22, 97, 23, 12, blue);
    for (let j = 98; j < 109; j += 3) r(22, j, 23, unit, zinc);
    r(20, 94, 27, 2, copper);
    r(28, 94, 11, 2, bulb);
    sill(3, 194);
    for (const x of [25, 68, 96, 142, 165]) {
      r(x, 109, 9, 1, copper);
      r(x+4, 111, 6, unit, clay);
    }
  } else if (kind === 'depot') {
    // A clipped canopy, an office and two closed roller shutters.
    r(14, 27, 150, 54, blue);
    r(10, 25, 25, 56, steel);
    r(12, 41, 22, 39, zinc);
    glazing(14, 46, 17, 15, false);
    r(15, 47, 3, 3, amber);
    r(20, 47, 3, 3, lit(0xf19c52));
    r(15, 52, 3, 3, copper);
    r(16, 63, 14, 18, shade);
    r(18, 65, 10, 9, steel);
    r(25, 75, 3, 1, mist);
    r(38, 14, 30, 12, shade);
    r(37, 13, 32, 2, zinc);
    for (let x = 41; x < 65; x += 3) r(x, 16, 1, 7, steel);
    r(143, 3, 2, 25, steel);
    for (let j = 0; j < 3; j++) r(139 + j, 5 + j*4, 10 - j*2, 1, zinc);
    poly(ink, 3,22, 159,22, 176,29, 176,38, 3,38);
    poly(steel, 4,22, 158,22, 174,29, 4,29);
    r(4, 22, 155, 1, mist);
    r(3, 28, 173, 2, zinc);
    r(3, 31, 173, 3, copper);
    r(3, 31, 173, 1, gold);
    r(3, 35, 173, 1, steel);
    for (const x of [39,80]) {
      r(x, 42, 36, 39, ink);
      r(x+2, 44, 32, 36, steel);
      for (let j = 46; j < 80; j += 3) {
        r(x+2, j, 32, 1, blue);
        r(x+2, j+1, 29, unit, zinc);
        if (x === 80 && j > 62) r(x+28-(j-62)/2, j+1, 5, unit, mist);
      }
      for (let i = 4; i < 32; i += 8) {
        r(x+i, 54, 6, 6, ink);
        r(x+i+1, 55, 4, 3, shade);
        r(x+i+1, 55, 3, 1, mist);
      }
      r(x+15, 74, 6, 2, ink);
      r(x+13, 40, 10, 1, lit(0xcbe5eb));
    }
    // Amber light recedes into the open repair bay behind the tool chest.
    r(120, 41, 40, 40, ink);
    r(122, 44, 36, 36, rust);
    poly(clay, 123,46, 157,46, 150,55, 129,55);
    r(129, 54, 21, 21, copper);
    r(130, 55, 19, 9, gold);
    for (const j of [47,51]) r(131, j, 17, 1, bulb);
    for (const x of [132,138,143,147]) r(x, 58, 2, 3+x%4, oxide);
    r(125, 64, 27, 3, rust);
    r(126, 67, 19, 9, shade);
    poly(copper, 129,75, 150,75, 159,81, 122,81);
    r(120, 42, 40, 3, steel);
    r(123, 43, 34, 2, bulb);
    r(145, 66, 17, 12, ink);
    r(146, 67, 14, 10, rgb(0xd94432));
    r(143, 65, 20, 1, mist);
    r(147, 63, 6, 2, shade);
    r(156, 61, 2, 4, zinc);
    for (const y of [68,71,74]) {
      r(146, y, 14, 1, rust);
      r(148, y, 8, unit, mist);
    }
    for (const x of [146,158]) r(x, 78, 3, 3, ink);
    for (const x of [34,116,162]) {
      r(x, 38, 4, 43, zinc);
      r(x, 67, 4, 14, gold);
      for (const y of [68,74]) line(x, y+3, x+3, y, ink, 2);
    }
    sill(4, 172);
    r(120, 81, 42, 2, clay);
    r(127, 81, 25, 1, gold);
    r(131, 84, 15, unit, copper);
  } else {
    // Left-facing recovery truck. Negative space separates the hook
    // and taut cable from the swept boom and the rear fender.
    poly(ink, 5,55, 27,51, 96,51, 118,56, 84,58, 24,58);
    r(12, 55, 88, 1, blue);
    r(45, 54, 15, 1, copper);
    r(63, 54, 17, 1, steel);
    r(13, 39, 84, 9, ink);
    r(54, 18, 4, 17, shade);
    r(54, 17, 2, 15, mist);
    r(53, 16, 5, 2, ink);
    // Glazed cab, long hood, rocker step and a ribbed chrome grille.
    poly(rust, 10,43, 12,29, 27,26, 34,13, 53,13, 55,43);
    poly(gold, 12,39, 13,29, 30,26, 35,14, 51,14, 53,39);
    poly(ink, 28,27, 35,15, 50,15, 51,27);
    poly(blue, 31,25, 36,16, 39,16, 37,25);
    poly(steel, 40,25, 41,16, 48,16, 49,25);
    poly(mist, 40,23, 41,16, 46,16);
    line(32, 24, 36, 16, frost, unit);
    r(34, 12, 19, 3, copper);
    r(34, 12, 18, 1, lemon);
    r(40, 10, 9, 2, ink);
    lamp(44, 8);
    r(39, 8, 2, 1, amber);
    r(47, 8, 2, 1, amber);
    r(12, 29, 19, 2, lemon);
    r(35, 29, 17, 2, lemon);
    r(35, 31, 16, 8, copper);
    r(49, 28, 1, 13, rust);
    r(44, 31, 4, 1, shade);
    r(33, 23, 3, 5, ink);
    r(33, 23, 2, 3, mist);
    r(10, 32, 6, 9, shade);
    for (let j = 33; j < 41; j += 2) r(10, j, 6, 1, mist);
    r(16, 33, 5, 4, rust);
    r(16, 33, 4, 3, bulb);
    r(8, 41, 12, 4, steel);
    r(8, 41, 12, 1, frost);
    r(36, 42, 17, 3, steel);
    r(36, 42, 17, 1, mist);
    // Box-section boom, hydraulic ram, winch, pulley and open steel hook.
    line(77, 33, 94, 13, ink, 4);
    line(77, 32, 94, 13, mist, 2);
    line(77, 32, 84, 24, steel, 4);
    line(60, 22, 101, 3, ink, 1 + unit);
    poly(ink, 58,32, 100,4, 104,7, 68,36);
    poly(copper, 59,31, 101,4, 103,6, 65,34);
    line(60, 30, 101, 4, lemon, 2);
    disc(62, 29, 6, ink);
    disc(62, 29, 4, steel);
    disc(62, 29, 2, mist);
    disc(102, 5, 4, ink);
    disc(102, 5, 2, gold);
    r(104, 5, 2, 18, ink);
    r(104, 6, unit, 16, mist);
    r(102, 21, 6, 4, gold);
    r(104, 24, 3, 6, shade);
    r(104, 25, 2, 5, mist);
    line(104, 29, 101, 32, ink, 3);
    line(101, 32, 98, 29, ink, 3);
    line(104, 29, 101, 32, frost, 2);
    line(101, 32, 98, 29, zinc, 2);
    r(98, 27, 2, 3, mist);
    r(53, 33, 43, 11, copper);
    r(54, 34, 42, 4, gold);
    r(54, 33, 42, 1, lemon);
    for (let x = 56; x <= 91; x += 6) line(x, 37, x+3, 34, ink, 2);
    r(54, 39, 14, 7, shade);
    r(55, 40, 12, 4, zinc);
    r(59, 40, 4, 2, ink);
    r(92, 40, 4, 3, ruby);
    for (const x of [28,79]) {
      disc(x, 46, 10, rust);
      disc(x, 46, 9, ink);
      disc(x, 46, 6, blue);
      disc(x, 46, 5, mist);
      disc(x, 46, 3, steel);
      disc(x, 46, 1, ink);
      r(x-3, 42, 5, 1, frost);
      r(x-4, 49, 7, 1, steel);
      line(x-10, 42, x-6, 37, copper, 2);
      r(x-6, 37, 12, 2, lemon);
      line(x+6, 37, x+10, 42, gold, 2);
    }
    for (const [x, y] of [[6,55], [113,56]]) {
      poly(clay, x-4,y, x-1,y-12, x+1,y-12, x+4,y);
      poly(gold, x-4,y, x-1,y-12, x,y-12, x,y);
      r(x-2, y-8, 4, 2, frost);
      r(x-3, y-4, 6, 2, mist);
      r(x-5, y-1, 10, 2, ink);
    }
  }
}
