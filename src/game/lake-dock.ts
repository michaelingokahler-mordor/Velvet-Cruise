import { FB, halve, mix, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { DRAW_DIST, FOG_START, PLAYER_Z, SEG_LEN } from './config';
import type { Seg } from './track';

// The steps meet the shore where it widens towards the point. Keep the
// projection shared between the jetty and its reflection in the lake.
// At 3.3 road half-widths the lodge is close to the size of the two cabins.
const SHORE=3.55,SPAN=3.3,WIDTH=288,HEIGHT=168;
const cache=new Map<number,Spr>();
const [deep,ink,shadow,blue,frost,silver,ice]=[
  0x090e26,0x151932,0x243450,0x315879,0x518ca6,0x8ac2d7,0xd1efff,
].map(rgb);
const [night,cedar,bark,copper,pine,wood,rail]=[
  0x2a1835,0x513045,0x884244,0xb85c41,0xe68c47,0xfcbb76,0xffe6ae,
].map(rgb);
const [red,coral,turquoise,foam]=[
  0xcd2039,0xff643e,0x1dbeb8,0x93f1e4,
].map(rgb);
const [candle,flame,honey,heat,lit]=[0xfffee1,0xffdf7c,0xffb534,0xf57521,0xfc5322]
  .map(c=>(rgb(c)&0xfeffffff)>>>0);

function brushes(f:ScaledSurface){
  const u=1/f.scale;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>f.rect(x,y,w,h,c);
  const p=(c:Col,...points:number[])=>f.poly(points,c);
  function line(x:number,y:number,X:number,Y:number,c:Col,w=1){
    const steps=Math.ceil(Math.max(1,Math.abs(X-x),Math.abs(Y-y))*f.scale);
    for(let i=0;i<=steps;i++)r(x+(X-x)*i/steps,y+(Y-y)*i/steps,w,w,c);
  }
  function oval(x:number,y:number,a:number,b:number,c:Col){
    for(let i=-b;i<b;i+=u){
      const dx=Math.sqrt(Math.max(0,1-((i+.5*u)/b)**2))*a;
      r(x-dx,y+i,2*dx,u,c);
    }
  }
  return {r,p,line,oval,u};
}
type Brushes=ReturnType<typeof brushes>;

// Broadside view of a wooden dinghy. The flat transom, swept bow and
// two seats share a single silhouette on the lake and at the landing.
function dinghy(b:Brushes,x:number,y:number,k:number,blueHull:boolean){
  const poly=(colour:Col,...points:number[])=>{
    for(let i=0;i<points.length;i+=2){
      points[i]=x+points[i]*k;
      points[i+1]=y+(points[i+1]-13)*k;
    }
    b.p(colour,...points);
  };
  poly(deep,0,3,7,0,39,1,58,-1,53,8,45,13,6,13,2,10);
  poly(wood,1,3,7,0,44,1,50,3,21,6);
  poly(night,2,4,8,1,47,2,38,7,10,7);
  for(const a of [16,34])poly(pine,a,2,a+4,2,a+1,7,a-4,7);
  // A low gunwale and a narrow strip of light along the chine.
  // Split each curved band at the bottom of its arc. The scanline
  // rasterizer fills convex spans and would otherwise cover the seats.
  const side=blueHull?blue:cedar,paint=blueHull?frost:copper;
  poly(side,1,4,24,7,24,12,7,12,3,10);
  poly(side,24,7,45,5,57,0,51,9,44,12,24,12);
  poly(paint,1,4,24,7,24,10,4,9);
  poly(paint,24,7,45,4,57,0,52,7,43,9,24,10);
  poly(silver,0,3,23,6,23,7,1,5);
  poly(ice,23,6,43,4,58,-1,56,2,44,6,23,7);
  poly(deep,5,11,43,11,51,9,45,13,7,13);
  poly(silver,7,12,23,12,20,13,6,13);
}

const boats=new Map<number,Spr>();
export function lakeBoat(d:1|2,blueHull:boolean):Spr {
  const key=blueHull?-d:d;
  const prior=boats.get(key);
  if(prior)return prior;
  const fb=new FB(58*d,14*d);
  dinghy(brushes(new ScaledSurface(fb,d)),0,14,1,blueHull);
  const art:Spr={w:fb.w,h:fb.h,data:fb.data,density:d};
  art.mip=halve(art);art.mip.mip=halve(art.mip);
  boats.set(key,art);
  return art;
}

function lodge(b:Brushes){
  const {r,p,line,oval,u}=b;
  // Cedar siding. Night on the gable, warm reflections under the overhang.
  r(41,81,161,67,ink);
  r(45,87,104,57,bark);r(150,90,49,56,cedar);
  p(bark,41,90,95,20,154,90);
  for(let y=44;y<143;y+=6){
    const edge=Math.max(0,89-y)*.77;
    r(45+edge,y,103-2*edge,2,cedar);
    r(46+edge,y+2,101-2*edge,u,copper);
    if(!edge)r(151,y,48,1,night);
  }
  // An inset bay opens directly onto the skiff.
  r(83,86,66,59,night);r(87,89,58,56,deep);
  r(90,95,52,47,ink);
  for(let x=92;x<144;x+=7)r(x,96,2,42,shadow);
  r(89,96,53,4,copper);r(89,97,53,1,wood);
  r(103,99,26,2,flame);r(106,101,20,1,heat);
  for(let i=0;i<3;i++){
    r(87,87+3*i,58,2,cedar);r(88,87+3*i,57,1,wood);
  }
  // Tall casements and bright fanlight panes. The crosspieces stay dark.
  function window(x:number,y:number,w:number,h:number){
    r(x-3,y-3,w+6,h+7,night);r(x-2,y-2,w+4,h+4,copper);
    r(x,y,w,h,lit);r(x+1,y+1,w-2,h-2,honey);
    r(x+1,y+2,w-2,h*.67,flame);r(x+2,y+2,w-4,h*.3,candle);
    p(heat,x,y+h,x,y+2,x+3,y+8,x+4,y+h);
    p(heat,x+w-5,y+h,x+w-4,y+12,x+w,y+2,x+w,y+h);
    r(x+w*.5-1,y,2,h,bark);r(x,y+h*.47,w,2,bark);
    r(x-4,y+h+1,w+8,3,rail);r(x-4,y+h+3,w+8,1,copper);
  }
  window(53,99,21,24);window(158,99,15,20);window(178,99,15,20);
  // Splayed roof supports and a little bench facing the water.
  for(const x of [40,77,145,197]){
    r(x,84,7,63,night);r(x+1,85,4,58,copper);r(x+1,88,1,54,wood);
    r(x-1,138,9,6,shadow);r(x,138,7,1,silver);
  }
  for(const [x,dir] of [[85,1],[144,-1]]){
    line(x,109,x+dir*13,91,cedar,3);line(x,107,x+dir*13,90,pine);
  }
  r(156,132,34,11,ink);r(155,132,36,3,pine);r(157,133,33,1,wood);
  for(const x of [158,184])r(x,135,3,8,copper);
  // Slate shingles on the long east-facing plane. A ridge catches moonlight.
  p(deep,92,16,169,22,222,96,148,91);
  p(blue,97,18,168,24,217,91,147,87);
  for(let i=0;i<10;i++){
    const x=99+4.9*i,y=20+6.6*i;
    line(x,y,x+69,y+5,shadow,2);
    line(x+1,y+2,x+69,y+7,frost,u);
    for(let j=0;j<4;j++){
      const a=12*j+6*(i%2)+6;
      line(x+a,y+a*.071+2,x+a+3,y+a*.071+6,shadow,u);
    }
  }
  p(ink,146,82,218,87,222,96,151,92);
  line(147,82,217,87,silver,2);
  line(148,85,217,90,blue,2);
  line(151,91,217,95,pine);
  line(93,16,168,22,ink,3);line(94,16,168,22,ice,2);
  // A masonry chimney and a small roof dormer.
  p(ink,147,5,165,5,165,43,146,40);
  r(149,9,10,30,blue);r(159,9,4,32,shadow);
  for(let y=11;y<=37;y+=5){r(149,y,11,1,frost);r(y%2===0?153:156,y,1,4,ink);}
  r(144,4,24,6,deep);r(145,4,22,2,silver);
  p(ink,139,70,152,49,170,50,184,72,167,73);
  p(frost,151,48,170,50,184,70,165,69);
  p(cedar,140,68,152,53,164,68,164,82,140,80);
  r(145,66,14,12,night);r(147,67,10,9,honey);r(151,67,2,9,bark);
  line(136,70,151,48,ice,2);line(151,48,166,69,silver,2);
  // Large front gable, crossed braces and a circular amber porthole.
  p(cedar,32,91,95,19,157,92);
  p(copper,45,87,95,28,145,87);
  for(let y=40;y<=85;y+=5){
    const dx=(y-28)*.82;
    r(95-dx,y,2*dx,2,bark);
  }
  r(42,82,107,7,night);r(43,83,104,3,pine);
  line(50,82,93,67,cedar,4);line(96,67,140,82,cedar,4);
  line(50,80,93,65,wood);line(96,65,140,80,wood);
  r(92,23,6,60,night);
  oval(95,61,17,17,night);oval(95,61,15,15,wood);
  oval(95,61,13,13,cedar);oval(95,61,11,11,honey);
  oval(95,60,9,8,flame);oval(95,58,7,5,candle);
  r(94,50,2,22,bark);r(84,60,22,2,bark);
  for(const side of [-1,1]){
    const x=95+side*66;
    line(91,13,x-4,90,deep,8);
    line(93,15,x-1,91,copper,4);
    line(94,14,x-1,90,side<0?ice:silver,2);
    line(94,20,x-2,96,wood);
    r(x-4,91,11,6,ink);r(x-3,92,8,2,pine);
  }
}

const LEAP=131,LAND=75,LEAVE_X=3.82,ENTER_X=4.42;
const sprayHeights=[.14,.33,.2,.5,.3,.43,.15,.37,.11];

// Each ring straddles the water line of its own segment. Its near half is
// drawn with the approaching rows, the far half just before the leap.
function ripples(fb:FB,fish:Seg,density:1|2,a:number,b:number){
  const d=(fish.cz1-PLAYER_Z)/SEG_LEN;
  if(d>179||d<33)return;
  const y=Math.round(fish.Y1),w=fish.W1;
  const ring=(x:number,t:number)=>{
    if(t<0||t>=1)return;
    const r=(.12+.78*t)*w,h=Math.max((.55+1.28*t)*density,r*.16);
    const k=Math.min(1,t*8,(1-t)*2.5);
    const lo=Math.max(a,y-Math.ceil(h)),hi=Math.min(b,y+Math.ceil(h));
    for(let j=lo;j<hi;j++){
      const i=Math.abs(j+.5-y)-.5;
      const u=Math.sqrt(Math.max(0,1-(i/h)**2)),v=Math.sqrt(Math.max(0,1-((i+1)/h)**2));
      const left=r*v,width=r*(u-v)+density;
      const fade=i+1>h?Math.max(.26,h-i):1;
      fb.rectA(x+left,j,width,1,foam,.92*k*fade);
      fb.rectA(x-left-width,j,width,1,ice,.87*k*fade);
    }
  };
  const start=fish.X1+LEAVE_X*w,end=fish.X1+ENTER_X*w;
  ring(start,(179-d)/72);ring(start,(155-d)/61);
  ring(end,(LAND+2-d)/36);ring(end,(LAND-6-d)/30);
}

// The next, nearer stretch of lake covers the water below the jetty.
// Paint its scanlines in the terrain pass and clip at the actual bank.
export function drawDockWater(fb:FB,s:Seg,dock:Seg,density:1|2,time:number,lT:number,lB:number,trout:Seg):void{
  const z=s.cz1+(dock.i-s.i)*SEG_LEN;
  if(z>=(DRAW_DIST-1)*SEG_LEN||s.Y2>=s.Y1||dock.W1<=0)return;
  const left=dock.X1+SHORE*dock.W1,unit=SPAN*dock.W1/WIDTH;
  const fade=Math.max(0,(z/(DRAW_DIST*SEG_LEN)-FOG_START)/(1-FOG_START));
  const strength=Math.max(0,1-fade*fade*1.1);
  const a=Math.max(0,Math.ceil(s.Y2-.5),Math.ceil(dock.Y1-.5));
  const b=Math.min(fb.h,Math.ceil(s.Y1-.5));
  const visible=left<fb.w&&left+unit*WIDTH>=0;
  for(let y=a;visible&&y<b;y++){
    const v=(y+.5-dock.Y1)/unit;
    if(v>90)break;
    const edge=lT+(lB-lT)*(y+.5-s.Y2)/(s.Y1-s.Y2);
    const wobble=Math.sin(.72*v+time*1.6)+.5*Math.sin(.22*v-time*1.1);
    const gain=strength*(1-v/90);
    const stroke=(x:number,r:number,c:Col,k:number)=>{
      const cx=left+(x+wobble*2.7)*unit;
      const lo=Math.max(0,Math.ceil(edge-.5),Math.round(cx-r*unit));
      const hi=Math.min(fb.w,Math.round(cx+r*unit));
      if(hi>lo)fb.rectA(lo,y,hi-lo,1,c,k*gain);
    };
    stroke(150,129,deep,.53);
    stroke(164,38,blue,.38*Math.max(0,1-v/9));
    for(const x of [29,64,96,176,270]){
      const gleam=.5+.5*Math.sin(x*1.61+v*.68-time*1.85);
      const width=(x===29||x===270?4:8)+gleam*6;
      stroke(x,width*1.55,heat,.32);
      stroke(x,width*(.37+gleam),honey,.38+gleam*.38);
      if(gleam>.4)stroke(x+gleam*5,width*.58,candle,gleam*.89);
    }
    if(v<4)stroke(164,36,foam,.42);
  }
  if(s.i<trout.i)ripples(fb,trout,density,a,b);
}

// The trout is forty segments closer than the pier. The camera's distance
// drives one continuous leap, so a fast pass always sees the full sequence.
export function drawLakeTrout(fb:FB,s:Seg,density:1|2,time:number):void{
  const d=(s.cz1-PLAYER_Z)/SEG_LEN;
  if(d>179||d<33)return;
  const w=s.W1,y=s.Y1;
  const start=s.X1+LEAVE_X*w,end=s.X1+ENTER_X*w;
  if(start-2*w>=fb.w||end+2*w<0)return;
  ripples(fb,s,density,0,Math.round(y));
  function spray(x:number,t:number){
    if(t<0||t>1)return;
    for(let i=0;i<sprayHeights.length;i++){
      const u=i/8-.5,life=t*(1+(i%3)*.18);
      if(life>=1)continue;
      const h=sprayHeights[i]*2*life*(1-life);
      const r=Math.max(1,w*.053*(1-life));
      fb.rectA(x+u*w*t*1.1,y-w*h-r,r,r,i%2?foam:ice,1-life*life);
    }
  }
  spray(start,(LEAP-d)/23);spray(end,(LAND+2-d)/24);
  const t=(LEAP-d)/(LEAP-LAND);
  if(t<0||t>1)return;
  const x=start+(end-start)*t,cy=y+w*(.26-.78*4*t*(1-t));
  const alpha=Math.atan(1.47*(1-2*t)),c=Math.cos(alpha),sn=Math.sin(alpha);
  const body=(colour:Col,...points:number[])=>{
    for(let i=0;i<points.length;i+=2){
      const u=points[i]*w*.015,v=points[i+1]*w*.015;
      points[i]=x+c*u+sn*v;
      points[i+1]=cy-sn*u+c*v;
    }
    fb.poly(points,colour,y);
  };
  // The head follows the tangent. The forked tail beats twice.
  const tail=Math.sin(t*Math.PI*4+time*.4)*2;
  for(const side of [-1,1])body(silver,-9,0,-18,tail+side*6,-16,tail,-11,tail);
  body(ink,-12,-3,-5,-7,5,-7,14,-3,16,2,7,6,-5,5,-12,2);
  body(blue,-11,-3,-5,-6,5,-6,13,-2,15,2,7,5,-5,4,-12,1);
  body(turquoise,-11,-2,-4,-5,6,-5,13,-2,15,1,-9,1);
  body(ice,-12,0,7,-4,15,1,8,4,-3,3);
  body(candle,-7,1,8,0,13,2,7,4,-2,3);
  body(foam,-7,-4,-6,-8,2,-5);
  body(coral,2,1,-5,5,-3,1);
  body(deep,7,-3,10,-3,10,0,7,0);
  if(t>.42&&t<.62){
    const glow=Math.sin((t-.42)*5*Math.PI);
    fb.rectA(x-density,cy-density,3*density,density,candle,glow);
    fb.rectA(x,cy-2*density,density,3*density,candle,glow);
  }
}

function landing(b:Brushes){
  const {r,p,line,oval}=b;
  // The left end is the ramp, the right end projects beyond the last post.
  p(ink,0,162,20,141,264,141,282,149,280,157,22,157,2,167);
  p(wood,1,161,20,141,263,141,278,149,21,149);
  for(let i=0;i<4;i++)r(22,142+i*2,242,1,copper);
  for(let x=30;x<264;x+=12)line(x,142,x+(x-134)*.04,149,cedar);
  for(let i=0;i<4;i++)line(5+3*i,159-i*4,20+3*i,156-i*4,cedar,2);
  r(0,163,10,5,cedar);r(0,162,10,2,wood);
  r(22,149,257,2,silver);r(22,151,257,3,cedar);
  r(22,151,257,1,wood);r(27,154,249,1,bark);
  for(const x of [25,63,103,143,186,228,266]){
    r(x,137,9,31,deep);r(x+1,139,6,27,cedar);r(x+2,140,2,22,copper);
    r(x-1,138,11,3,shadow);r(x-1,137,11,2,silver);
    r(x,143,9,2,wood);r(x,145,9,2,night);
    r(x+1,160,6,3,shadow);r(x-2,166,13,2,blue);
  }
  function lamp(x:number,y:number){
    r(x-3,y,6,146-y,deep);r(x-1,y,2,146-y,copper);
    r(x-6,y+13,12,4,ink);r(x-5,y+13,10,2,wood);
    p(night,x-7,y,x+7,y,x+5,y+13,x-5,y+13);
    p(heat,x-5,y,x+5,y,x+3,y+12,x-3,y+12);
    r(x-3,y+1,6,8,flame);r(x-1,y+2,3,7,candle);
    p(ink,x-10,y,x,y-9,x+10,y);r(x-10,y,20,2,blue);
    r(x-1,y-10,2,4,shadow);line(x-8,y-1,x,y-8,ice);
  }
  lamp(29,108);lamp(270,115);
  // Rope handrail, lifebuoy and mooring bollards.
  for(let i=0;i<38;i++){
    const v=i/38;
    r(29+i,130+12*v+4*Math.sin(v*Math.PI),2,2,wood);
  }
  oval(63,135,15,15,night);oval(63,135,13,13,coral);
  r(59,122,8,25,candle);r(50,131,26,8,candle);
  oval(63,135,9,9,red);oval(63,135,7,7,cedar);
  r(61,129,4,12,copper);r(60,137,6,1,rail);
  for(const x of [85,240]){
    r(x,134,6,14,ink);r(x,136,2,10,blue);
    r(x-2,133,10,3,deep);r(x-2,133,10,1,ice);
  }
  // Lines slacken slightly between the bollards and the two ends of the boat.
  line(88,136,106,151,wood,1.7);line(106,151,126,155,wood,1.7);
  line(205,150,221,148,wood,1.7);line(221,148,243,135,wood,1.7);
  dinghy(b,124,168,1.43,true);
}

function boathouse(d:1|2) {
  const prior=cache.get(d);
  if(prior)return prior;
  const fb=new FB(WIDTH*d,HEIGHT*d),brush=brushes(new ScaledSurface(fb,d));
  lodge(brush);
  landing(brush);
  const art:Spr={w:fb.w,h:fb.h,data:fb.data,density:d};
  art.mip=halve(art);
  art.mip.mip=halve(art.mip);
  art.mip.mip.mip=halve(art.mip.mip);
  cache.set(d,art);
  return art;
}

export function drawLakeDock(fb:FB,s:Seg,density:1|2,tint:number[],fog:number,haze:Col,distance:number,time:number):void{
  const left=s.X1+s.W1*SHORE,width=s.W1*SPAN;
  if(left>=fb.w||left+width<0||width<=0)return;
  const unit=width/WIDTH;
  // The ramp extends a little way back over the grassy verge.
  fb.rect(left-7*unit,s.Y1-3*unit,17*unit,Math.max(1,unit*3),mix(cedar,haze,fog));
  fb.rect(left-7*unit,s.Y1-4*unit,17*unit,Math.max(1,unit*1.5),mix(pine,haze,fog));
  let art=boathouse(density),size=unit/density;
  while(art.mip&&size<.6){art=art.mip;size*=2;}
  fb.blit(art,left+width*.5,s.Y1,size,{tr:tint[0],tg:tint[1],tb:tint[2],fog,fogCol:haze});
  // A glimmer on the two panes, restrained in the distance.
  if(distance<185){
    for(const [x,y] of [[29,113],[270,120]]){
      const dx=unit*(9+Math.sin(time*1.8+x)),dy=unit*8;
      fb.rectA(left+x*unit-dx,s.Y1+(y-HEIGHT)*unit-dy,2*dx,dy*2,flame,.12*(1-fog));
    }
  }
}
