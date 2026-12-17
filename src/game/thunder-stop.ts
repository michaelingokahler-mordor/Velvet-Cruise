import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { drawText } from '../core/font';

export type StopSite = 'fuel' | 'fuelSign' | 'truckStop';
const sizes = {fuel: [216, 100], fuelSign: [72, 140], truckStop: [236, 76]};
const cache = new Map<string, Spr>();

export function stopArt(kind: StopSite, density: 1 | 2): Spr {
  const key = kind + density;
  let sprite = cache.get(key);
  if (!sprite) {
    const [w,h] = sizes[kind], target = new FB(w*density, h*density);
    paint(new ScaledSurface(target, density), kind);
    sprite = {w:target.w, h:target.h, data:target.data, density};
    sprite.mip = halve(sprite);
    sprite.mip.mip = halve(sprite.mip);
    cache.set(key, sprite);
  }
  return sprite;
}

const lit = (hex:number):Col => (rgb(hex) & 0xfeffffff) >>> 0;
const [ink,shade,slate,steel,chrome,white] = [0x1c2033,0x30384b,0x54687e,0x829eae,0xc0d6d7,0xf6f1dc].map(rgb);
const [petrol,teal,sea,brick,red,orange,gold] = [0x143c4b,0x1f7280,0x41bdb4,0x952f32,0xdd3f2a,0xff7840,0xffbf48].map(rgb);
const [aqua,neon,amber,bulb,tail] = [0x76fff0,0xffdc50,0xff9f33,0xfff5cc,0xff5030].map(lit);

function paint(fb:ScaledSurface, kind:StopSite):void {
  const d=fb.scale, unit=1/d;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>fb.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>fb.poly(p,c);
  function line(x:number,y:number,u:number,v:number,c:Col,w=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))*d));
    for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,w,w,c);
  }
  function disc(x:number,y:number,n:number,c:Col) {
    for(let j=-n;j<n;j+=unit) {
      const dx=Math.round(Math.sqrt(n*n-(j+unit/2)**2)*d)/d;
      r(x-dx,y+j,2*dx,unit,c);
    }
  }
  function bolt(x:number,y:number) {
    poly(neon,x+4,y,x+15,y,x+3,y+14,x-9,y+19);
    poly(neon,x-9,y+16,x+13,y+12,x+11,y+17,x-11,y+21);
    poly(neon,x+4,y+16,x+12,y+16,x-8,y+34);
    line(x-7,y+16,x+5,y+1,bulb);
    line(x-6,y+31,x+5,y+17,bulb,unit);
  }

  if(kind==='fuelSign') {
    // Two enamel legs and a projecting neon disc share the shop's colours.
    r(9,134,54,5,shade);
    r(12,133,48,3,steel);
    r(15,138,42,2,ink);
    for(const x of [23,41]) {
      r(x,46,9,87,ink);
      r(x+1,49,6,84,teal);
      r(x+1,51,2,81,sea);
      r(x+2,71,1,39,aqua);
      r(x-1,125,11,8,slate);
      r(x-1,125,11,1,chrome);
    }
    for(const y of [83,112])r(31,y,10,3,shade);
    disc(36,31,29,ink);
    disc(36,30,28,red);
    disc(36,30,26,neon);
    disc(36,30,24,petrol);
    disc(36,30,21,teal);
    disc(36,30,20,petrol);
    bolt(35,12);
    poly(ink,0,50,68,44,72,65,6,73);
    poly(red,1,49,67,43,71,63,5,71);
    poly(petrol,4,50,65,46,68,62,7,68);
    line(2,49,67,43,neon,2);
    line(6,69,69,62,aqua,2);
    for(let i=0;i<4;i++)drawText(fb,'FUEL'[i],13+12*i,52-i,bulb,{scale:2});
    for(let i=0;i<3;i++)r(13+i*5,74+i*3,45-i*10,1,amber);
    return;
  }

  // A damp apron catches strips of light directly beneath the lamps.
  const floor=fb.h-5;
  poly(rgb(0x443638),1,floor,17,floor-7,fb.w-24,floor-7,fb.w-1,floor,fb.w-14,floor+4,30,floor+5);
  r(16,floor+1,fb.w-27,2,rgb(0x715446));
  r(32,floor+3,fb.w-60,1,shade);
  if(kind==='fuel') {
    // Illuminated shop set back beyond the pump islands.
    r(119,43,89,50,shade);
    r(124,48,81,38,white);
    r(127,53,75,31,petrol);
    for(const x of [130,147,164,183]) {
      r(x,54,15,27,teal);
      r(x,54,15,3,amber);
      r(x+1,55,12,1,bulb);
      poly(sea,x,57,x+9,57,x,68);
      for(const j of [64,71,78]) {
        for(let i=1;i<13;i+=3)r(x+i,j-3,2,3,(x+i+j)%3===0?orange:chrome);
        r(x,j,15,1,shade);
        r(x,j+1,15,unit,steel);
      }
    }
    r(165,52,18,40,ink);
    r(167,53,14,37,chrome);
    r(168,55,12,31,petrol);
    r(169,56,10,22,steel);
    poly(chrome,169,56,178,56,169,71);
    r(177,70,2,6,gold);
    r(119,34,91,16,teal);
    r(119,34,91,2,aqua);
    r(119,48,91,2,ink);
    r(119,50,91,1,neon);
    drawText(fb,'SHOP',181,39,bulb,{align:'center'});
    r(118,87,46,5,slate);
    r(184,87,24,5,slate);
    // Warm recessed ceiling and the curved, swept-up canopy fascia.
    poly(shade,4,21,161,19,141,48,30,48);
    poly(steel,10,24,157,24,140,45,33,45);
    for(const x of [32,76,120]) {
      r(x+5,42,10,48,ink);
      r(x+6,44,6,46,chrome);
      r(x+6,44,2,46,white);
      r(x+6,75,6,15,teal);
      r(x+5,84,10,6,shade);
      r(x-5,39,27,4,slate);
      r(x-3,39,23,3,bulb);
      r(x+1,42,14,1,neon);
    }
    for(let x=3;x<163;x+=unit) {
      const t=(x-3)/160;
      const y=Math.round(d*(21-17*(1-t)**4-10*t**4))/d;
      const depth=Math.round(d*(14+2*t))/d;
      r(x,y,unit,depth+2,ink);
      r(x,y,unit,depth,brick);
      r(x,y,unit,2,neon);
      r(x,y+2,unit,6,red);
      r(x,y+2,unit,unit,orange);
      r(x,y+8,unit,2,amber);
      r(x,y+10,unit,depth-10,teal);
      r(x,y+depth-2,unit,2,aqua);
    }
    // Side hoses loop back into the nozzle holsters.
    for(const x of [29,73,117]) {
      r(x-9,90,35,5,ink);
      r(x-8,90,33,2,chrome);
      r(x-6,92,28,1,slate);
      r(x-3,94,20,1,orange);
      r(x+4,96,12,unit,orange);
      r(x-1,55,19,35,brick);
      r(x,54,16,35,red);
      r(x,54,16,3,neon);
      r(x+1,58,14,14,white);
      r(x+2,59,12,8,petrol);
      for(const i of [3,7,11]) {
        r(x+i,61,2,3,aqua);
        r(x+i,62,1,1,teal);
      }
      r(x+2,68,4,2,teal);
      r(x+9,68,5,2,orange);
      r(x,73,16,3,teal);
      r(x,73,16,1,aqua);
      r(x+1,77,2,9,orange);
      r(x,87,17,3,shade);
      r(x+18,60,4,3,ink);
      r(x+21,61,2,19,ink);
      r(x+18,78,4,3,ink);
      line(x+19,79,x+15,68,ink,2);
      r(x+17,68,2,5,steel);
      r(x+22,65,unit,11,steel);
    }
    // End-of-island bollards and the spill from the storefront.
    for(const x of [13,56,100,143,199]) {
      r(x,82,3,11,shade);
      r(x,83,2,8,gold);
      r(x,84,2,2,bulb);
    }
    for(const [x,w] of [[152,14],[169,24],[184,18]]) {
      r(x,floor-2,w,1,sea);
      r(x+3,floor,w-6,unit,steel);
    }
    return;
  }

  // Both tractors are parked nose-out in three-quarter view. The distant
  // ends of the vans converge towards the same horizon above the hardstand.
  function rig(x:number,y:number,scarlet:boolean) {
    const body=scarlet?red:rgb(0x337ba9), shadow=scarlet?brick:rgb(0x274670);
    const trim=scarlet?orange:rgb(0x69bbdd), stripe=scarlet?gold:white;
    const rect=(a:number,b:number,w:number,h:number,c:Col)=>r(x+a,y+b,w,h,c);
    const shape=(c:Col,...p:number[])=>fb.poly(p.map((v,i)=>v+(i%2?y:x)),c);
    const edge=(a:number,b:number,u:number,v:number,c:Col,w=1)=>line(x+a,y+b,x+u,y+v,c,w);
    function wheel(a:number,b:number,n:number) {
      disc(x+a,y+b,n,ink);
      disc(x+a,y+b,n-2,slate);
      disc(x+a,y+b,n-3,chrome);
      disc(x+a,y+b,Math.max(1,n-5),steel);
      rect(a-1,b-1,2,2,shade);
      rect(a-2,b-n+3,3,unit,white);
    }

    shape(ink,0,62,32,55,104,51,110,54,61,64,5,66);
    // Riveted box van, raised roof seam, coloured belt and rear tandems.
    rect(43,7,21,41,slate);
    shape(steel,58,7,109,13,109,44,58,50);
    shape(chrome,60,8,108,14,108,38,60,42);
    shape(scarlet?teal:shadow,60,24,108,25,108,31,60,32);
    edge(60,25,108,26,scarlet?sea:trim,2);
    edge(60,39,108,36,white);
    edge(58,7,109,13,white);
    edge(58,43,109,39,shade,2);
    for(let i=61;i<109;i+=7) {
      const t=(i-60)/48;
      rect(i,9+6*t,unit,32-9*t,steel);
      rect(i,43-4*t,2,1,i%2?amber:tail);
    }
    rect(52,47,45,5,ink);
    for(const i of [91,102])wheel(i,49,6);
    for(const i of [67,80])wheel(i,52,7);
    edge(60,46,87,44,chrome,2);
    // Sleeper, split windscreen, chromed exhausts and roof clearance lights.
    rect(34,12,25,32,shadow);
    shape(body,34,11,45,scarlet?7:4,58,7,58,37,35,39);
    edge(45,scarlet?7:4,58,7,trim,2);
    rect(48,15,8,7,ink);
    rect(49,16,6,5,slate);
    rect(46,27,12,2,stripe);
    for(const a of [9,56]) {
      rect(a,2,5,42,ink);
      rect(a+1,2,3,39,steel);
      rect(a+1,4,1,37,white);
      rect(a,2,5,2,shade);
      rect(a+1,1,4,1,chrome);
      for(const b of [20,32])rect(a,b,5,1,slate);
    }
    shape(body,10,37,13,14,42,14,47,18,47,46,12,49);
    rect(13,15,25,15,ink);
    for(const i of [14,26]) {
      rect(i,17,11,11,slate);
      shape(steel,i,17,i+10,17,i+2,25,i,25);
      edge(i+1,21,i+5,17,chrome,unit);
      rect(i+1,26,8,1,ink);
    }
    shape(ink,39,16,46,19,46,30,39,28);
    shape(steel,40,18,45,20,45,27,40,26);
    rect(12,12,29,4,shadow);
    rect(12,12,29,1,trim);
    for(let a=14;a<40;a+=5)rect(a,13,2,2,amber);
    rect(41,32,5,2,stripe);
    rect(42,35,3,1,chrome);
    // Mirrors project past both sides of the cab.
    for(const a of [6,41]){
      rect(a,19,5,2,ink);
      rect(a,19,3,8,chrome);
      rect(a+1,20,2,5,steel);
    }
    rect(42,45,19,10,ink);
    rect(43,46,17,8,steel);
    rect(44,47,15,2,white);
    rect(44,51,15,2,slate);
    for(const a of [46,55])rect(a,46,1,8,shade);
    // Long hood with a bright shoulder and a full-height slatted grille.
    shape(body,3,42,13,30,35,30,39,47,27,56,3,55);
    shape(trim,4,39,14,30,34,30,24,39);
    edge(15,38,23,30,chrome);
    edge(24,39,36,32,stripe,2);
    rect(5,38,19,20,ink);
    rect(6,39,17,18,chrome);
    rect(7,40,15,16,ink);
    for(let a=8;a<22;a+=2)rect(a,40,unit,16,steel);
    rect(7,46,15,1,chrome);
    rect(13,45,3,3,body);
    wheel(36,55,9);
    wheel(9,58,7);
    for(const a of [0,24]){
      rect(a,44,7,14,shadow);
      rect(a,44,7,7,body);
      rect(a,46,6,4,ink);
      rect(a+1,46,4,3,bulb);
      rect(a+1,51,4,2,amber);
    }
    edge(28,47,33,43,body,3);
    rect(33,43,8,3,trim);
    edge(40,44,45,49,body,2);
    rect(0,57,31,5,slate);
    rect(0,57,31,2,chrome);
    rect(3,59,24,1,steel);
    rect(11,58,7,3,ink);
    rect(12,59,5,1,gold);
  }
  for(const a of [21,129,231])line(a,68,a-14,73,steel,2);
  rig(118,1,false);
  rig(8,7,true);
  for(const a of [11,33,121,145]){
    r(a,floor,5,unit,gold);
    r(a+3,floor+2,8,unit,steel);
  }
}
