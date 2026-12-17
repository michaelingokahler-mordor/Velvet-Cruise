import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

type RadarKind = 'limit' | 'camera' | 'flash';
const cache = new Map<string, Spr>();
const lit = (hex: number): Col => (rgb(hex) & 0xfeffffff) >>> 0;
const [ink, shell, graphite, blue, steel, zinc, frost] =
  [0x111320, 0x232737, 0x343b4e, 0x536076, 0x7d8ca0, 0xb0bec9, 0xe7eeed].map(rgb);

// All three frames share the same ground anchor. The flash is centred on
// the upper lens, 84 logical pixels above the footing, in both profiles.
export function radarArt(kind: RadarKind, density: 1 | 2): Spr {
  const key = kind + density;
  let sprite = cache.get(key);
  if (!sprite) {
    const target = new FB(72*density, 112*density);
    const fb = new ScaledSurface(target, density);
    if (kind === 'limit') limitSign(fb);
    else column(fb, kind === 'flash');
    sprite = { w: target.w, h: target.h, data: target.data, density };
    sprite.mip = halve(sprite);
    sprite.mip.mip = halve(sprite.mip);
    cache.set(key, sprite);
  }
  return sprite;
}

function disc(fb: ScaledSurface, x: number, y: number, radius: number, color: Col): void {
  const d = fb.scale;
  for (let j = -radius*d; j < radius*d; j++) {
    const r = Math.round(Math.sqrt((radius*d)**2 - (j+.5)**2));
    fb.target.hline(y*d+j, x*d-r, x*d+r, color);
  }
}

function limitSign(fb: ScaledSurface): void {
  fb.rect(32,64,8,45,ink);
  fb.rect(33,69,6,40,steel);
  fb.rect(34,71,2,37,frost);
  fb.rect(37,71,2,37,blue);
  fb.rect(30,104,12,6,graphite);
  fb.rect(31,104,10,2,zinc);
  fb.rect(25,109,22,3,ink);
  fb.rect(27,109,15,1,steel);

  // Retroreflective face, a rolled steel rim and a narrow shadow under it.
  disc(fb,36,37,36,ink);
  disc(fb,36,36,36,zinc);
  disc(fb,36,36,35,lit(0xfff8e9));
  disc(fb,36,36,33,lit(0xec292b));
  disc(fb,36,36,27,lit(0xfffdf0));

  // Wide strokes and clear counters survive the two small mip levels.
  // Leave the one unfooted and the zero unslashed, like road numerals.
  const black = rgb(0x121322);
  fb.poly([12,30,19,24,22,24,22,28,12,36],black);
  fb.rect(18,25,5,23,black);

  fb.poly([26,28,30,24,38,24,42,28,42,34,31,45,26,45,26,42,37,32,37,29,26,29],black);
  fb.rect(26,28,5,4,black);
  fb.rect(26,43,16,5,black);

  fb.poly([45,28,49,24,55,24,59,28,59,44,55,48,49,48,45,44],black);
  fb.rect(50,29,5,14,lit(0xfffdf0));
}

function column(fb: ScaledSurface, flash: boolean): void {
  // A cast base with rain catching on the bevel and two anchor bolts.
  fb.poly([18,111,21,105,51,105,54,111],blue);
  fb.rect(18,110,36,2,ink);
  fb.rect(21,106,30,2,steel);
  for (const x of [22,48]) fb.rect(x,105,2,2,frost);

  // Cool vertical reflections taper around the curved black housing.
  fb.rect(24,9,24,96,ink);
  fb.rect(25,10,21,94,shell);
  fb.rect(26,10,6,94,graphite);
  fb.rect(27,10,2,94,blue);
  fb.rect(44,10,2,94,graphite);
  fb.rect(26,7,20,4,ink);
  fb.rect(28,6,16,2,steel);
  fb.rect(25,9,22,2,graphite);
  fb.rect(26,9,9,1,zinc);

  for (const y of [15,39,61,99]) {
    fb.rect(23,y,26,5,ink);
    fb.rect(24,y,24,3,steel);
    fb.rect(25,y,6,3,frost);
    fb.rect(31,y,10,3,zinc);
    fb.rect(45,y,3,3,blue);
    fb.rect(24,y+3,23,1,graphite);
    fb.rect(23,y+1,2,3,blue);
    fb.rect(46,y+1,3,3,graphite);
    fb.rect(28,y-1,16,1,steel);
    fb.rect(29,y-1,6,1,frost);
  }
  // Two smoked-glass bands, only the upper one exposes the red optic.
  for (const y of [19,43]) {
    fb.rect(25,y,22,18,ink);
    fb.rect(26,y,2,18,graphite);
    fb.rect(28,y,1/fb.scale,13,steel);
    fb.rect(44,y+2,1,16,graphite);
  }
  disc(fb,36,52,6,graphite); disc(fb,36,52,4,ink);
  fb.rect(34,49,3,2,steel);
  disc(fb,36,28,8,graphite);
  disc(fb,36,28,7,lit(0xa7192d)); disc(fb,36,28,5,lit(0xff352e));
  fb.rect(33,25,3,2,lit(0xffbb87));
  fb.rect(35,28,3,2,lit(0xe41821));

  // Recessed service door and a small etched radio-wave pictogram.
  fb.rect(31,69,12,25,ink); fb.rect(32,70,10,23,shell);
  fb.rect(39,87,2,4,blue); fb.rect(39,87,2,1,zinc);
  fb.rect(33,77,2,2,zinc);
  for (const r of [3,6]) {
    for (let y=-r+1;y<r;y++) {
      const dx = Math.round(Math.sqrt(r*r-y*y));
      fb.rect(34+dx,78+y,1,1,zinc);
    }
  }

  if (flash) {
    const pearl = lit(0xfffff4), pale = lit(0xffebaf), gold = lit(0xffae66);
    // The light kicks off the two metal collars as the strobe fires.
    for (const y of [15,39]) fb.rect(26,y,19,2,pale);
    for (const sign of [-1,1]) {
      fb.poly([36,23,36+sign*34,28,36,33],gold);
      fb.poly([31,28,36,28+sign*26,41,28],pale);
      for (const v of [-1,1])
        fb.poly([36+sign*6,28,36+sign*17,28+v*17,36,28+v*6],pale);
      fb.poly([36,25,36+sign*30,28,36,31],pearl);
      fb.poly([33,28,36,28+sign*23,39,28],pearl);
    }
    disc(fb,36,28,10,pearl);
  }
}
