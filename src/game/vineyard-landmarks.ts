import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

type Density = 1 | 2;
const tractors = new Map<Density, Spr>();
const mills = new WeakMap<Spr, { tower: Uint32Array; phases: Spr[] }>();
const ink = rgb(0x282331), iron = rgb(0x42404a), steel = rgb(0x938b80);
const cream = rgb(0xffedb5), brass = rgb(0xce9444), wine = rgb(0x762732);
const red = rgb(0xc73527), paint = rgb(0xf45330), glint = rgb(0xff9951);

function sprite(target: FB, density: Density): Spr {
  const result: Spr = {w: target.w, h: target.h, data: target.data, density};
  result.mip = halve(result);
  result.mip.mip = halve(result.mip);
  return result;
}

function disc(fb: ScaledSurface, x: number, y: number, r: number, c: Col): void {
  const d = fb.scale;
  for (let j = Math.floor((y-r)*d); j < (y+r)*d; j++) {
    const dy = (j+.5)/d-y;
    if (Math.abs(dy) > r) continue;
    const dx = Math.sqrt(r*r-dy*dy);
    fb.target.hline(j, Math.round((x-dx)*d), Math.round((x+dx)*d), c);
  }
}

// The wheels share a ground line. A broken highlight on the upper tread
// separates the drive tyre from the red mudguard at smaller scales.
function wheel(fb: ScaledSurface, x: number, r: number, drive = false): void {
  const y = 54-r, n = drive ? 20 : 14;
  disc(fb, x, y, r-.45, ink);
  disc(fb, x, y-1, r-1.6, iron);
  disc(fb, x, y+.7, r-2, ink);
  for (let i = 0; i < n; i++) {
    const a = i * 2*Math.PI/n;
    const lug = (radius: number, t: number) => [x+radius*Math.cos(a+t), y+radius*Math.sin(a+t)];
    fb.poly([...lug(r,-1.7/n), ...lug(r,1.9/n), ...lug(r-2,3/n), ...lug(r-2,-.8/n)],
      i > n/2 ? rgb(0x59525b) : ink);
  }
  const rim = r*.57;
  disc(fb, x, y, rim+.5, steel);
  disc(fb, x, y-.5, rim-.3, cream);
  disc(fb, x, y, rim-1.5, drive ? wine : iron);
  disc(fb, x, y+.5, rim-2, red);
  if (drive) {
    for (let i = 0; i < 6; i++) {
      const a = i*Math.PI/3;
      disc(fb, x+5*Math.cos(a), y+5*Math.sin(a), .85, cream);
    }
  }
  disc(fb, x, y, drive ? 3.2 : 1.8, wine);
  disc(fb, x-.5, y-.5, drive ? 2 : 1, glint);
}

function grapeBin(fb: ScaledSurface, x: number, y: number, green: boolean): void {
  const wood = rgb(0x995435), oak = rgb(0xe1974e), shade = rgb(0x59352e);
  const a = green ? rgb(0x657337) : rgb(0x543052);
  const b = green ? rgb(0xb2b942) : rgb(0x844678);
  const c = green ? rgb(0xebd950) : rgb(0xd17da2);
  // Clusters heaped above the back rail, with a folded leaf and a twig.
  fb.rect(x+1,y-4,15,7,shade);
  fb.rect(x+2,y-4,14,1,oak);
  fb.poly([x+2,y,x+2,y-5,x+6,y-8,x+12,y-7,x+16,y-3,x+16,y],a);
  for (const [u,v] of [[6,-6],[10,-7],[13,-5],[4,-3],[8,-4],[11,-2],[14,-2],[6,-1]]) {
    disc(fb,x+u,y+v,1.9,b);
    fb.rect(x+u-1,y+v-1,1.4,1.2,c);
  }
  fb.poly([x+6,y-6,x+2,y-7,x+1,y-10,x+6,y-9,x+9,y-7],rgb(0x5e8033));
  fb.rect(x+3,y-9,3,1,rgb(0xb5b747));
  fb.rect(x,y,17,11,shade);
  for (const v of [0,4,8]) {
    fb.rect(x+1,y+v,15,3,wood);
    fb.rect(x+1,y+v,15,1,oak);
  }
  fb.rect(x+2,y,2,11,brass);
  fb.rect(x+13,y,2,11,brass);
  fb.rect(x+6,y+1,5,1.5,shade);
  fb.rect(x+2,y+2,1,1,ink);
  fb.rect(x+13,y+2,1,1,ink);
}

/** An open orchard tractor with a sun canopy, a drawbar and a harvest cart.
 * Artwork faces left. The two profiles share the same 128 by 54 footprint. */
export function harvestTractor(density: Density): Spr {
  const hit = tractors.get(density);
  if (hit) return hit;
  const target = new FB(128*density, 54*density), fb = new ScaledSurface(target, density);
  const rect = fb.rect.bind(fb);
  // Trailer frame, axle and loaded boxes.
  rect(57,39,39,3,ink);
  rect(62,39,23,1,steel);
  fb.poly([70,35,76,35,89,41,81,41],iron);
  rect(73,35,52,5,ink);
  rect(76,39,46,3,iron);
  rect(71,34,56,3,brass);
  for (let j=0;j<3;j++) grapeBin(fb,73+17*j,24,j===1);
  rect(72,34,54,2,rgb(0xb06335));
  rect(73,34,52,1,glint);
  for (const x of [72,89,106,123]) {
    rect(x,22,3,16,iron);
    rect(x,23,1,14,steel);
    rect(x+1,32,1,1,cream);
  }
  rect(124,36,3,3,wine);
  rect(125,36,2,2,paint);
  wheel(fb,100,9);
  // Rolled-edge canopy, slender supports, seat and steering column.
  rect(49,8,2,19,ink);
  rect(55,7,3,20,iron);
  rect(55,8,1,18,steel);
  fb.poly([29,6,34,2,57,2,62,6,62,9,29,9],wine);
  fb.poly([29,6,34,2,57,2,61,6],cream);
  rect(29,6,33,2,brass);
  rect(30,6,25,1,rgb(0xffdb7d));
  fb.poly([41,22,48,22,50,16,53,16,52,25,42,25],ink);
  rect(42,21,8,2,rgb(0x966143));
  fb.poly([33,18,35,17,42,27,40,28],iron);
  fb.poly([30,19,38,14,39,16,31,21],ink);
  // Exhaust, oil bath air filter and the dark engine block below the cowling.
  rect(16,7,3,16,ink);
  rect(15,9,5,8,iron);
  rect(16,9,1,8,steel);
  rect(15,6,4,2,iron);
  rect(25,15,3,8,iron);
  rect(24,14,5,2,ink);
  rect(10,30,44,11,ink);
  rect(15,33,23,4,iron);
  rect(23,36,13,1,steel);
  rect(27,38,7,3,wine);
  rect(28,40,7,1,brass);
  rect(1,36,16,6,ink);
  rect(1,36,11,2,steel);
  // Red bonnet and front grille, seen slightly from the left.
  fb.poly([3,24,7,20,31,20,38,24,38,33,9,36,3,34],wine);
  fb.poly([5,23,10,20,31,20,37,23,37,31,9,34],red);
  fb.poly([5,23,10,20,31,20,36,23,11,25],paint);
  rect(8,21,22,1,glint);
  rect(12,25,23,1,cream);
  rect(12,27,20,2,paint);
  for (let x=15;x<25;x+=2) rect(x,28,1,4,wine);
  rect(28,27,5,2,brass);
  rect(4,24,7,11,ink);
  for (const x of [5,7,9]) rect(x,25,1,9,steel);
  disc(fb,11,26,3,wine);
  disc(fb,10.5,25.5,2,cream);
  // Flared mudguard and the large rear tyre.
  fb.poly([30,31,34,21,42,18,58,18,65,23,67,32,57,32,35,34],wine);
  fb.poly([31,29,35,21,43,19,58,19,65,23,66,29,57,26,38,27],red);
  rect(40,19,19,2,paint);
  rect(43,19,13,1,glint);
  rect(62,21,4,3,brass);
  rect(63,21,3,2,cream);
  wheel(fb,14,9);
  wheel(fb,49,16,true);
  const result = sprite(target,density);
  tractors.set(density,result);
  return result;
}

// Keep the stonework and tiled roof of the original 66 by 112 mill. Its
// painted sails extend behind both sides of the upper tower.
function fixedTower(base: Spr): Uint32Array {
  const d = base.density ?? 1, data = base.data.slice();
  for (let y=0;y<60*d;y++) {
    const row = Math.floor(y/d);
    const half = row < 16 ? 1 : row < 43 ? 1 + Math.floor((row-16)*.5) : row < 58 ? 12 : 13;
    data.fill(0,y*base.w,y*base.w+(33-half)*d);
    data.fill(0,y*base.w+(33+half)*d,(y+1)*base.w);
  }
  return data;
}

/** Four identical linen sails on a wooden lattice. A quarter revolution
 * repeats exactly, so the two mip levels are built at most once per phase. */
export function turningMill(base: Spr, time: number): Spr {
  let mill = mills.get(base);
  if (!mill) {
    mill = {tower:fixedTower(base), phases:[]};
    mills.set(base,mill);
  }
  const frames = 64;
  const phase = ((Math.floor(time*20) % frames) + frames) % frames;
  const cached = mill.phases[phase];
  if (cached) return cached;
  const density = base.density ?? 1;
  const target = new FB(base.w,base.h), fb = new ScaledSurface(target,density);
  target.data.set(mill.tower);
  const frame = rgb(0x684331), ash = rgb(0xae7445), linen = rgb(0xffedbc);
  for (let j=0;j<4;j++) {
    const angle = (j + phase/frames + .45) * Math.PI/2;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const pt = (r: number, t: number) => [33+r*dx-t*dy,32.5+r*dy+t*dx];
    const panel = (r0: number, r1: number, a: number, b: number, c: Col) =>
      fb.poly([...pt(r0,a), ...pt(r1,a), ...pt(r1,b), ...pt(r0,b)],c);
    panel(0,30.5,-1.4,1.4,ink);
    panel(1,30,-.8,.7,ash);
    panel(7,30.5,.65,6.6,frame);
    panel(8,29.5,1.3,5.8,linen);
    panel(8,29.5,4.7,5.8,rgb(0xe2bb7b));
    for (let k=9;k<30;k+=4) panel(k,k+.75,.6,6.6,ash);
    panel(26,28,1.1,6.1,rgb(0xbc5f39));
  }
  disc(fb,33,32.5,4,ink);
  disc(fb,33,32.5,3,ash);
  disc(fb,33,32.5,1.5,cream);
  const result = sprite(target,density);
  mill.phases[phase] = result;
  return result;
}
