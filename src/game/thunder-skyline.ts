import { FB, halve, mix, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { cellRand } from './terrain';

export type CityBlock = 'wharf' | 'offices' | 'crown' | 'tenements';
type Density = 1 | 2;
const heights = { wharf: 100, offices: 112, crown: 178, tenements: 96 };
const cache = new Map<string, Spr>();
const light = (hex: number): Col => ((rgb(hex) & 0x00ffffff) | 0xfe000000) >>> 0;
const ink = rgb(0x303046), violet = rgb(0x49465d), slate = rgb(0x525d78);
const steel = rgb(0x7888a1), silver = rgb(0xb7c2ce), rain = rgb(0x93afc0);
const warm = light(0xffc56b), cream = light(0xffe6a2), amber = light(0xe98e51);
const beacon = light(0xff6452);

// Fine balustrades stay a native pixel wide. Load-bearing cables need a
// full logical pixel or the container can appear detached at a distance.
function wire(f: ScaledSurface, x: number, y: number, u: number, v: number, col: Col, heavy=false): void {
  const d = f.scale, n = Math.ceil(d*Math.max(Math.abs(x-u), Math.abs(y-v)));
  for (let i=0; i<=n; i++) {
    const px = Math.round((x+(u-x)*i/n)*d), py = Math.round((y+(v-y)*i/n)*d);
    if (heavy && d===2) f.target.rect(px,py,2,2,col);
    else f.target.pset(px,py,col);
  }
}

// A few adjacent rooms share their light. Larger glass surfaces also pick up
// strips of blue raincloud and a copper reflection from the western sky.
function office(f: ScaledSurface, x: number, top: number, width: number, glass = false): void {
  const h = f.h-top, flank = Math.floor(width*.24), edge = x+width-1;
  f.rect(x,top,width,h,violet);
  f.rect(x+flank,top,width-flank,h,glass ? rgb(0x667e98) : rgb(0x706f84));
  f.rect(x+flank,top,2,h,rain);
  f.rect(edge,top,1,h,steel);
  for (let y=top+4; y<f.h-2; y+=6) {
    f.rect(x+1,y,width-2,4,ink);
    f.rect(x+flank+1,y,width-flank-2,3,slate);
    for (let u=x+2; u<=edge-4; u+=4) {
      const room = cellRand(Math.floor((u-x)/8), y+x), glint = u-x+.25*(y-top);
      const on = room>.77 || cellRand(u,y)>.93;
      const pane = on ? (room>.91 ? cream : room>.74 ? warm : amber)
        : u<x+flank ? violet : !glass ? slate : glint%28<7 ? rain : glint%28<11 ? rgb(0xb79b91) : steel;
      f.rect(u,y,3,3,pane);
      if (f.scale===2) f.rect(u,y+2.5,3,.5,on ? amber : violet);
    }
  }
  f.rect(x-1,top-1,width+2,2,ink);
  f.rect(x+flank,top-1,width-flank+1,1,silver);
}

function offices(f: ScaledSurface): void {
  // A low plant room and two aerials break up the roofline.
  f.rect(121,19,12,10,slate); f.rect(121,19,12,1,rain);
  office(f,95,28,47);
  f.rect(50,9,37,11,slate); f.rect(66,6,18,6,steel);
  f.rect(66,6,3,6,slate); f.rect(52,1,1,9,ink); f.rect(51,1,2,2,beacon);
  f.rect(58,5,1,6,silver);
  office(f,39,16,64,true);
  // A rain-slick corner column and set-back vertical curtain wall.
  for (const x of [39,54,94,101]) {
    f.rect(x,16,2,96,slate); f.rect(x+1,16,1,96,silver);
  }
  for (const y of [16,49,85]) {
    f.rect(39,y,64,3,ink); f.rect(55,y,48,1,steel);
    f.rect(56,y+1,37,1,y===16 ? warm : rain);
  }
  f.rect(7,44,25,10,steel); f.rect(8,46,22,3,violet);
  office(f,1,52,47);
  office(f,119,63,56,true);
  f.rect(123,61,49,2,rain); f.rect(134,61,21,1,cream);
}

function wharf(f: ScaledSurface): void {
  const paint = rgb(0xed6b31), sun = rgb(0xffad52), rust = rgb(0x934135);
  // The travelling gantry has two splayed legs and an open track beneath.
  for (const side of [-1,1]) {
    const x = 58+side*13, foot = x+side*14;
    f.poly([x-4,46,x+4,46,foot+5,95,foot-5,95],rust);
    f.poly([x-2,46,x+3,46,foot+4,95,foot-1,95],paint);
    f.rect(foot-7,91,14,6,ink);
  }
  f.rect(40,56,36,4,rust); f.rect(40,56,36,2,sun);
  // A-frame, backstay, counterweight and the cable to the tip of the jib.
  wire(f,21,38,53,4,ink,true); wire(f,53,4,152,8,ink,true); wire(f,53,5,110,24,violet);
  f.poly([33,40,50,5,54,5,39,40],rust);
  f.poly([37,40,52,4,55,4,41,40],paint);
  f.poly([52,4,56,4,72,41,66,41],paint);
  f.rect(50,3,8,4,ink); f.rect(52,2,4,2,beacon);
  f.rect(19,38,64,9,rust); f.rect(19,38,64,4,paint);
  f.rect(18,38,65,1,sun); f.rect(19,41,17,10,slate); f.rect(19,41,17,3,rain);
  for (let x=21;x<35;x+=4) f.rect(x,45,2,5,violet);
  // Lattice boom with a tapered underside. The pulley is vertically above
  // the spreader bar of the hanging blue container.
  f.poly([62,35,156,5,156,8,62,39],paint);
  f.poly([62,45,156,9,156,12,62,48],rust);
  wire(f,63,35,156,5,sun);
  for (let i=0;i<10;i++) {
    const x=65+9*i;
    wire(f,x,44-3.45*i,x+4,35-2.85*i,paint);
    wire(f,x+4,35-2.85*i,x+9,40.5-3.45*i,sun);
  }
  f.rect(151,6,6,6,ink); f.rect(152,6,4,4,sun);
  f.poly([61,34,76,34,80,40,80,49,61,49],ink);
  f.rect(62,35,13,5,rain); f.rect(64,36,4,4,slate); f.rect(69,35,1,6,ink);
  f.rect(62,41,17,7,paint); f.rect(61,41,18,1,sun); f.rect(75,42,3,2,cream);
  f.rect(124,18,10,5,ink); f.rect(125,18,8,3,paint);
  for (const x of [126,132]) f.rect(x,22,1,26,ink);
  wire(f,126,47,116,53,ink,true); wire(f,132,47,142,53,ink,true);
  f.rect(115,53,28,2,sun);
  function box(x: number,y: number,face: Col): void {
    f.rect(x,y,32,12,ink); f.rect(x+1,y+1,30,10,face);
    f.rect(x+1,y+1,30,1,mix(face,silver,.6));
    for (let i=3;i<30;i+=3) f.rect(x+i,y+2,1,9,mix(face,ink,.5));
    f.rect(x+3,y+3,4,2,silver);
  }
  box(113,55,rgb(0x377e96));
  // Sawtooth shed roofs and lit clerestory panes.
  for (const x of [0,20,40]) {
    f.rect(x,76,20,24,slate);
    f.poly([x,76,x+17,65,x+20,65,x+20,76],violet);
    wire(f,x,76,x+17,65,silver); f.rect(x+15,69,3,6,warm);
    f.rect(x+1,76,19,2,rain); f.rect(x+2,79,16,20,ink);
    for (let i=0;i<4;i++) f.rect(x+3+i*4,80,3,4,i===1 ? amber : cream);
    f.rect(x+3,86,14,13,steel);
    for (let i=88;i<99;i+=3) f.rect(x+3,i,14,1,slate);
  }
  box(68,76,rust); box(64,88,rgb(0x3e798c)); box(96,88,rgb(0xb65a40));
  box(143,76,steel); box(143,88,rust); f.rect(0,98,176,2,ink);
}

function crown(f: ScaledSurface): void {
  const brass=rgb(0xd29154), ochre=rgb(0x916447), stone=rgb(0x9693a0);
  // Two receding blocks leave the needle and the stepped shoulders in silhouette.
  office(f,15,113,53); office(f,112,98,43);
  f.rect(87,2,2,31,brass); f.rect(88,1,1,29,cream); f.rect(86,1,4,2,beacon);
  f.rect(85,17,6,16,ochre); f.rect(87,16,2,18,warm);
  // Repeated setbacks with broad cool masonry ribs. The lit strips follow
  // one continuous shaft from street level up into the gilded fan.
  for (const [radius,top] of [[11,38],[17,51],[23,68],[29,93],[35,122]]) {
    f.rect(88-radius,top,2*radius,178-top,ink);
    f.rect(89-radius,top+1,2*radius-2,177-top,slate);
    f.rect(88-radius,top,2*radius,2,brass);
    f.rect(88-radius,top,2*radius,1,cream);
  }
  for (let b=0;b<=5;b++) {
    const top=[51,53,56,71,96,125][b];
    for (const side of [-1,1]) {
      const x=side<0 ? 83-b*6 : 89+b*6;
      f.rect(x,top,4,178-top,ink);
      f.rect(x-1,top-2,1,180-top,side>0 ? silver : stone);
      for (let y=top+1;y<176;y+=6) {
        const a=cellRand(x,y);
        const col=a>.76 ? warm : a>.64 ? amber : side>0 ? steel : slate;
        f.rect(x+1,y,2,4,col);
      }
      f.rect(x+1,top,2,b===0 ? 19 : 10,brass);
      f.rect(x+1,top,1,7,cream);
    }
  }
  // The golden crown is built in receding chevrons, with a second, smaller
  // sunburst over the entrance below. Retain the dark gaps at small scales.
  for (let tier=0;tier<3;tier++) {
    const y=20+tier*8, r=10+tier*3;
    f.poly([88-r,y+19,88,y,88+r,y+19,88+r,y+24,88-r,y+24],ochre);
    f.poly([88-r+1,y+18,88,y,88+r-1,y+18,88,y+6],warm);
    f.poly([88-r+2,y+20,88,y+6,88+r-2,y+20,88,y+11],violet);
    wire(f,88-r,y+18,88,y,cream); wire(f,88,y,88+r,y+18,cream);
  }
  for (let i=-3;i<=3;i++) {
    const x=87+4*i, top=46+Math.abs(i)*3;
    f.rect(x,top,2,64-top,brass); f.rect(x,top,1,60-top,cream);
  }
  f.rect(87,51,2,110,stone); f.rect(88,51,1,24,warm);
  office(f,1,135,45); office(f,135,127,40);
  f.rect(67,154,42,24,ink);
  for (let i=-4;i<=4;i++) {
    const top=142+Math.abs(i)*3;
    f.rect(86+i*4,top,3,178-top,ochre);
    f.rect(87+i*4,top,1,169-top,warm);
  }
}

function tenements(f: ScaledSurface): void {
  // A timber roof tank on a cross-braced steel frame.
  for (const x of [54,68]) f.rect(x,17,2,17,ink);
  wire(f,54,20,69,32,ink); wire(f,69,20,54,32,ink);
  f.rect(52,6,20,15,ink);
  for (let i=0;i<18;i++) {
    const c=i<5 ? 0x78504a : i<13 ? 0xb77653 : 0xe7a567;
    f.rect(53+i,6,1,14,i%3 ? rgb(c) : mix(rgb(c),ink,.32));
  }
  f.rect(52,10,20,1,ink); f.rect(52,17,20,1,ink);
  f.poly([49,7,62,1,75,7],slate); wire(f,62,1,75,7,silver);
  f.rect(49,7,26,1,ink);
  for (const [x,y] of [[20,33],[33,36],[92,20],[128,38],[154,32]]) {
    f.rect(x,y,5,21,violet); f.rect(x+3,y,2,21,rgb(0xb67460));
    f.rect(x-1,y,7,2,ink); f.rect(x-1,y,7,1,rain);
  }
  for (const [x,y,w,brick] of [[0,47,45,0x95605a],[42,32,66,0xad6e56],[105,51,38,0xbd8668],[140,42,36,0x855762]]) {
    const base=rgb(brick), shade=mix(base,ink,.45);
    f.rect(x,y,w,96-y,base); f.rect(x,y,7,96-y,shade);
    for (let j=y+2;j<96;j+=3) {
      const u=x+8+Math.floor(cellRand(x,j)*(w-14));
      f.rect(u,j,5,1,cellRand(j,x)>.4 ? shade : mix(base,silver,.4));
    }
    for (let u=x+9;u<x+w-5;u+=10) {
      for (let v=y+6;v<92;v+=13) {
        const a=cellRand(u,v);
        const pane=a>.81 ? cream : a>.59 ? warm : a>.52 ? amber : slate;
        f.rect(u-1,v-1,8,10,shade); f.rect(u,v,6,8,ink);
        f.rect(u+1,v+1,4,6,pane); f.rect(u+1,v+3,4,1,ink);
        if(f.scale===2)f.rect(u+3,v,0.5,8,ink);
        f.rect(u-1,v-1,8,1,rgb(0xd89d7a)); f.rect(u-1,v+8,8,1,steel);
      }
    }
    f.rect(x,y,w,3,ink); f.rect(x,y-1,w,1,rain); f.rect(x+7,y+2,w-7,1,shade);
  }
  // Stairs zigzag from one grated landing to the next.
  for (const x of [8,73]) {
    const top=x===8 ? 60 : 45;
    for(let y=top;y<96;y+=13) {
      f.rect(x,y,22,2,ink);
      f.rect(x,y-4,22,1,ink);
      for(let u=x;u<x+22;u+=3)wire(f,u,y-4,u,y,ink);
      const dir=(y-top)%26===0 ? 1 : -1;
      const left=x+(dir===1 ? 3 : 18);
      wire(f,left,y-4,left+dir*15,y+9,ink);
      for (let i=0;i<=7;i++)f.rect(left+dir*i*2,y+Math.round(i*1.7),3,2,ink);
    }
  }
}

const draw = {wharf, offices, crown, tenements};
export function cityBlock(kind: CityBlock, density: Density): Spr {
  const key = kind+density;
  const cached = cache.get(key);
  if(cached) return cached;
  const fb = new FB(176*density, heights[kind]*density);
  draw[kind](new ScaledSurface(fb,density));
  const result: Spr = {w: fb.w, h: fb.h, density, data: fb.data};
  result.mip = halve(result);
  result.mip.mip = halve(result.mip);
  cache.set(key,result);
  return result;
}
