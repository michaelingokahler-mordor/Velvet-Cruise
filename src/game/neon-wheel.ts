import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

const cabins=16, phases=24;
const cache=new Map<number,{phase:number;art:Spr}>();

/** One turn in 48 seconds. Identical cabins repeat after one bay. Only keep
 * the current pose per density, including its filtered distance levels. */
export function neonWheel(density:1|2,time:number):Spr {
  const phase=Math.floor(time*8)%phases;
  const prior=cache.get(density);
  if(prior?.phase===phase)return prior.art;
  const fb=new FB(180*density,166*density);
  paint(new ScaledSurface(fb,density),phase);
  const art:Spr={w:fb.w,h:fb.h,data:fb.data,density};
  art.mip=halve(art);
  art.mip.mip=halve(art.mip);
  cache.set(density,{phase,art});
  return art;
}

const [ink,navy,violet,lilac,wine,ruby,copper,sea,lagoon]=[
  0x100c27,0x211c42,0x523676,0x9b75ba,0x59204d,0xaf285d,0xd78c5d,0x193250,0x28738b,
].map(rgb);
const [pink,rose,cyan,gold,cream]=[0xf1399e,0xff85c4,0x4bdede,0xffbd56,0xffe6a3]
  .map(c=>(rgb(c)&0xfeffffff)>>>0);

function paint(fb:ScaledSurface,phase:number) {
  const cx=90,cy=69,u=1/fb.scale;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>fb.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>fb.poly(p,c);
  function line(a:number,b:number,x:number,y:number,w:number,c:Col) {
    const k=w*.5/Math.hypot(x-a,y-b),dx=(y-b)*k,dy=(a-x)*k;
    poly(c,a-dx,b-dy,x-dx,y-dy,x+dx,y+dy,a+dx,b+dy);
  }
  function ring(radius:number,thickness:number,c:Col) {
    const inside=radius-thickness;
    for(let i=-radius;i<radius;i+=u){
      const dy=i+u*.5;
      const a=Math.round(Math.sqrt(radius*radius-dy*dy)/u)*u;
      const b=inside>Math.abs(dy)?Math.round(Math.sqrt(inside*inside-dy*dy)/u)*u:0;
      r(cx-a,cy+i,a-b,u,c);r(cx+b,cy+i,a-b,u,c);
    }
  }

  // Spokes and diagonal rim braces turn about the same axle as the hangers.
  const step=Math.PI*2/cabins;
  for(let i=0;i<cabins;i++){
    const a=step*(i+phase/phases),dx=Math.sin(a),dy=-Math.cos(a);
    const x=cx+64*dx,y=cy+64*dy;
    line(cx,cy,x,y,3,navy);line(cx,cy,x,y,1.5,lilac);
    line(cx,cy,cx+dx*28,cy+dy*28,2.5,ruby);
    for(const b of [a-step/2,a+step/2])line(x,y,cx+55*Math.sin(b),cy-55*Math.cos(b),1.5,ruby);
  }
  // A continuous double rail keeps the silhouette steady between poses.
  ring(67,7,ink);ring(66,4,ruby);ring(65,2,pink);
  ring(57,4,navy);ring(56,1.5,rose);
  ring(25,4,ink);ring(24,2,gold);

  // The axis pins turn with the rim. Each cabin hangs vertically beneath its pin.
  for(let i=0;i<cabins;i++){
    const a=step*(i+phase/phases);
    const x=cx+Math.round(64*Math.sin(a)/u)*u,y=cy-Math.round(64*Math.cos(a)/u)*u;
    r(x-2,y-2,4,8,ink);r(x-1,y-1,2,2,cream);
    poly(ink,x-8,y+6,x-5,y+3,x+5,y+3,x+8,y+6,x+6,y+15,x+4,y+16,x-4,y+16,x-6,y+15);
    r(x-7,y+6,14,2,gold);r(x-5,y+4,10,2,ruby);
    r(x-5,y+8,10,4,sea);r(x-5,y+8,4,3,cyan);r(x+1,y+8,4,3,lagoon);
    r(x-5,y+12,10,2,ruby);r(x-4,y+14,8,1,rose);
  }

  // A-frame feet bear on the deck. The nearest handrail covers the lowest car.
  for(const d of [-1,1]){
    const x=cx+37*d;
    line(cx,cy,x,153,9,ink);line(cx,cy,x,153,6,violet);
    line(cx+d,cy,x+d,153,2,gold);
    r(x-6,146,12,8,ink);r(x-4,147,8,6,violet);
  }
  ring(14,14,ink);ring(12,12,ruby);ring(10,10,wine);ring(10,1,rose);
  poly(gold,cx,60,93,cy,cx,78,87,cy);poly(cream,81,cy,cx,66,99,cy,cx,72);
  for(let x=7;x<=169;x+=18){
    if(x<169) {
      line(x+3,156,x+19,165,2,violet);line(x+19,156,x+3,165,2,navy);
    }
    r(x,153,5,13,ink);r(x+1,158,1,7,lagoon);
  }
  for(let x=5;x<180;x+=10)r(x-1,144,2,9,ink);
  r(4,144,172,2,navy);r(5,144,170,1,copper);
  r(1,151,178,7,ink);r(3,152,174,2,lagoon);r(4,152,172,1,cyan);
  for(let x=6;x<179;x+=8)r(x,155,3,1,gold);
  for(const x of [6,30,150,174]) {
    r(x-1,132,2,19,ink);r(x-3,131,6,6,ink);r(x-2,132,4,4,gold);
    r(x-1,132,2,3,cream);r(x-4,130,8,2,navy);r(x-2,129,4,1,pink);
  }
}
