import type { SpriteBank } from '../core/assets';
import { FB, rgb, type Spr } from '../core/fb';
import { ScaledSurface, type DrawSurface } from '../core/draw-surface';
import { FLY_TIME, LAND_TIME, losses, type Breakables, type Strike } from './breakables';
import { cellRand } from './terrain';

// Slices are in logical atlas pixels so Classic and Plus use their own art.
function slice(s: Spr, x: number, y: number, w: number, h: number): Spr {
  const density = s.density ?? 1;
  w *= density; h *= density;
  const data = new Uint32Array(w * h);
  for (let i = 0; i < h; i++) {
    const j = (y * density + i) * s.w + x * density;
    data.set(s.data.subarray(j, j + w), i * w);
  }
  return { w, h, data, density };
}

// The boards overlap on the rack. Draw the missing sides and tails here.
function board(density: 1 | 2, palette: number[]): Spr {
  const w = 12 * density, h = 48 * density;
  const fb = new FB(w,h), pen = new ScaledSurface(fb,density);
  const [edge, base, light, stripe] = palette.map(rgb);
  pen.poly([5,0,7,0,10,5,12,17,11,34,9,47,3,47,1,34,0,17,2,5],edge);
  pen.poly([5,1,7,1,9,5,11,17,10,34,8,46,4,46,2,34,1,17,3,5],base);
  pen.poly([6,1,9,6,11,17,10,34,8,46,6,46],light);
  pen.poly([1,20,11,14,11,18,1,24],stripe);
  pen.poly([1,25,11,19,11,20,1,26],stripe);
  pen.rect(5,2,1,43,edge);
  return {w,h,data:fb.data,density};
}

const cache = new WeakMap<SpriteBank, Map<string,Spr>>();
function part(bank: SpriteBank, key: string): Spr | undefined {
  let group = cache.get(bank);
  if (!group) cache.set(bank, group = new Map());
  const prior = group.get(key);
  if (prior) return prior;
  const d = bank.get('surfboards')?.density ?? 1;
  const cut = (name:string, x:number, y:number, w:number, h:number) => {
    const s = bank.get(name);
    return s && slice(s, x,y,w,h);
  };
  let sprite: Spr | undefined;
  switch (key) {
    case 'umbrella_a': case 'umbrella_b': sprite=cut(key,0,0,40,45); break;
    case 'surfboards': sprite=board(d,[0x923c1d,0xf4a52d,0xffdb55,0xfff7ce]); break;
    case 'teal': sprite=board(d,[0x12374b,0x208580,0x49d4bb,0xfff5dc]); break;
    case 'ivory': sprite=board(d,[0x273b63,0xb6c4df,0xfffcf5,0x3f79c9]); break;
    case 'coral': sprite=board(d,[0x812d33,0xea5348,0xff9776,0xffefa2]); break;
    case 'straw': {
      const fb=new FB(24*d,20*d), pen=new ScaledSurface(fb,d);
      for (let i=0;i<20;i++) {
        const tx=cellRand(i,8)*24, ty=cellRand(i,33)*13;
        const base=7+cellRand(i,54)*10;
        pen.poly([base,20,tx,ty,tx+2,ty+1,base+1,20],rgb(chips.straw[i%3]));
      }
      sprite={w:fb.w,h:fb.h,data:fb.data,density:d};
      break;
    }
    case 'cactus': sprite=cut(key,10,0,28,28); break;
    case 'bud': sprite=cut('cactus',0,12,12,16); break;
    case 'saguaro': sprite=cut(key,16,0,14,68); break;
    case 'arm': sprite=cut('saguaro',29,8,17,45); break;
    case 'elbow': sprite=cut('saguaro',0,22,16,48); break;
    case 'barrels': sprite=cut(key,14,14,14,16); break;
    case 'skull_post': sprite=cut(key,0,0,26,23); break;
    case 'snowman': sprite=cut(key,8,0,14,18); break;
    case 'hat': sprite=cut('snowman',9,0,12,8); break;
    case 'post': sprite=cut('beach_rail',0,0,4,18); break;
    case 'plank': sprite=cut('hitch_rail',14,8,34,5); break;
    case 'snow_marker': sprite=cut(key,2,0,6,55); break;
    case 'sign_left': case 'sign_right': sprite=cut(key,0,0,32,37); break;
    case 'ice_sign': sprite=cut(key,0,0,24,49); break;
    default: sprite=bank.get(key);
  }
  if (sprite) group.set(key, sprite);
  return sprite;
}

const boards = ['surfboards','teal','ivory','coral','plank'];
const timber = ['plank','post','post','plank','post','post'];
const chips = {
  wood: [0x663739,0xd18c52,0xffd999],
  leaves: [0x235444,0x74ac39,0xd9e96d],
  steel: [0x445076,0xffca30,0xf5f2e7],
  straw: [0xb47731,0xf3b632,0xffeb87],
  snow: [0x8eabd6,0xc6e8ff,0xffffff],
};

function spray(fb: DrawSurface, hit: Strike, x: number, y: number): void {
  const k = hit.kind, t = hit.age;
  const palette = k === 'haybale' || k === 'tumbleweed' ? chips.straw :
    k === 'bush' || k === 'saguaro' || k === 'cactus' ? chips.leaves :
    k === 'snowman' ? chips.snow :
    k.startsWith('sign_') || k === 'ice_sign' || k === 'snow_marker' ? chips.steel : chips.wood;
  const count = k === 'haybale' ? 45 : k === 'snowman' || k === 'bush' ? 29 : 14;
  for (let i=0; i<count; i++) {
    const a=cellRand(i,13), b=cellRand(i,21);
    const px=x+(a-.5)*(205+150*hit.speed)*t;
    const py=y-(65+b*198)*t+300*t*t;
    const size = 1+Math.floor(3*cellRand(i,58));
    const col = rgb(palette[i%3]);
    if (palette === chips.snow) {
      fb.rect(px-size,py-1,2*size,3,col);
      fb.rect(px-1,py-size,2,2*size,col);
    } else {
      const dx = Math.cos(t*18+i) * (size+1), dy = Math.sin(t*18+i) * size;
      fb.poly([px-dx,py-dy,px+1,py-1,px+dx,py+dy,px-1,py+1],col);
    }
  }
  if (k === 'snowman' && !hit.caught) {
    const cx=x-108*t, cy=y-215*t+267*t*t;
    fb.poly([cx,cy,cx+3,cy+4,cx+10,cy-4],rgb(0xff7629));
  }
}

// The seat is an anchor, not the centre of rotation. The pole and board
// stay wedged behind the occupants even as their top ends whip sideways.
export function drawDebris(fb: DrawSurface, bank: SpriteBank, state: Breakables, x: number, y: number, tint: number[]): void {
  if (!state.bursts.length && !state.cargo && !state.departing) return;
  const light={tr:tint[0],tg:tint[1],tb:tint[2]};
  for (const hit of state.bursts) {
    const k=hit.kind, t=hit.age, u=t/FLY_TIME;
    const keys = k === 'surfboards' ? boards : k === 'beach_rail' || k === 'hitch_rail' ? timber :
      k === 'saguaro' ? ['saguaro','arm','elbow'] : k === 'cactus' ? ['cactus','bud'] :
      k === 'barrels' ? ['barrels','barrels','barrels','barrels','barrels'] :
      k === 'snowman' && !hit.caught ? ['hat'] : k === 'bush' ? [] : [k];
    const ox=x+hit.x, oy=y-32;
    spray(fb,hit,ox,oy);
    for (let i=hit.caught && k!=='haybale'?1:0; i<keys.length; i++) {
      const spr=part(bank,keys[i]);
      if (!spr) continue;
      const side = i%2 ? -hit.side : hit.side;
      const radius = (i<2?1:.64)*(136+58*hit.speed);
      const skip = hit.closed && !i;
      const dx = side*(radius*(skip?Math.max(0,(u-.36)/.64):u) + (i%3)*6);
      const height = spr.h/(spr.density??1);
      const lift = (i===0?72:38+cellRand(i,47)*47) * (.66+hit.speed*.55);
      const from = oy-height*.49;
      // The soft top gives a second kick as the object skips off it.
      const v = skip ? (u < .36 ? u/.36 : (u-.36)/.64) : u;
      const roof = y-49-height*.54;
      const cy=skip && u<.36 ? from+(roof-from)*v-102*v*(1-v) :
        (skip ? roof : from)*(1-v)+(y+height)*v-4*lift*v*(1-v);
      const angle=side*(i*.7 + u*(i===0?5.7:8.7+i));
      fb.blitRot(spr,ox+dx,cy,angle,1.08+u*.36,light);
    }
  }

  function seat(hit: Strike, time: number, direction: number, forward: boolean): void {
    const spr = part(bank,hit.kind==='haybale'?'straw':hit.kind);
    if (!spr) return;
    const t = Math.min(1, hit.age/LAND_TIME);
    const long = hit.kind.startsWith('umbrella') || hit.kind === 'surfboards';
    const height = spr.h/(spr.density??1);
    const angle = (long ? -.46 : -.16) + state.lean*.32 +
      Math.sin(state.flutter)*(.055+hit.speed*.11) + (1-t)*hit.side*2.35;
    const scale = (hit.kind==='snowman'?1.25:long?1:.87) + .22*(1-t);
    const half = height*scale*.49;
    const u=time/FLY_TIME;
    const cx=x+hit.x*(1-t)+Math.sin(angle)*half + direction*(forward?40:188)*u;
    const cy=y-33-(long?3:7)*t-Math.cos(angle)*half-202*t*(1-t) - (forward?96*u:256*u*(1-u)-86*u);
    fb.blitRot(spr,cx,cy,angle+direction*7*u,scale*(forward?1-u:1+u*.3),light);
  }
  const gone = state.departing;
  if (gone) seat(gone.strike,gone.age,gone.direction,gone.reason==='brake');
  if (state.cargo) seat(state.cargo,0,0,false);
}

const poses = new WeakMap<Spr,Map<number,Spr>>();
function head(dir: string): number { return dir==='left'?50:dir==='right'?54:55; }

// Move the blonde hair within the open cockpit. Cache the few poses per
// body/steering frame and keep the original atlas untouched.
export function passengerPose(s: Spr, dir: string, hit: Strike): Spr {
  const duck = hit.age < .22 && losses[hit.kind] >= .05;
  const lean = hit.caught && hit.kind === 'cactus' && hit.age >= .22 && hit.age < .82;
  if (!duck && !lean) return s;
  const key = duck ? 1 : 2;
  let frames = poses.get(s);
  if (!frames) poses.set(s, frames = new Map());
  const saved = frames.get(key);
  if (saved) return saved;
  const d=s.density??1, data=s.data.slice(), start=(head(dir)-5)*d;
  const hair: number[] = [];
  for (let row=0;row<11*d;row++) for (let col=0;col<20*d;col++) {
    const i=row*s.w+start+col, c=s.data[i];
    const r=c&255, g=c>>8&255, b=c>>16&255;
    if (!(c>>>24) || r<104 || g<59 || r<b*1.65 || g<b*1.28) continue;
    hair.push(i);
    data[i]=row<d?0:rgb(0x291e36);
  }
  const offset = duck?3*d*s.w:3*d;
  for (const i of hair) data[i+offset]=s.data[i];
  const result={w:s.w,h:s.h,density:d,data};
  frames.set(key,result);
  return result;
}

export function drawReproach(fb: DrawSurface, x: number, y: number, dir: string, hit: Strike): void {
  if (hit.age < .24 || hit.age > .81 || losses[hit.kind] < .05) return;
  const hx=Math.round(x)+head(dir)-44+(hit.caught&&hit.kind==='cactus'?3:0);
  const hy=Math.round(y)-45;
  const outline=rgb(0x4c2035), skin=rgb(0xffb284), hi=rgb(0xffdeac);
  // Turn toward the driver, scowl and pump a fist twice.
  fb.rect(hx-6,hy+1,6,7,outline);
  fb.rect(hx-6,hy+3,5,4,skin);
  fb.rect(hx-7,hy+4,2,1,hi);
  fb.rect(hx-5,hy+2,2,2,outline);
  fb.rect(hx-6,hy+6,3,1,rgb(0xb22539));
  const top=hy-5+Math.round(2*Math.sin(hit.age*24));
  fb.poly([hx-11,top+3,hx-7,top+3,hx-7,hy+6,hx-3,hy+9,hx-9,hy+9,hx-11,hy+6],outline);
  fb.poly([hx-10,top+4,hx-8,top+4,hx-8,hy+6,hx-6,hy+8,hx-9,hy+8,hx-10,hy+6],skin);
  fb.rect(hx-12,top,6,5,outline);
  fb.rect(hx-11,top+1,4,3,skin);
  fb.rect(hx-11,top+1,3,1,hi);
}
