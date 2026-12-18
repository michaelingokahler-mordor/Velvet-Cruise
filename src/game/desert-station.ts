import { FB, halve, mix, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { drawText } from '../core/font';
import type { Seg } from './track';

// The apron in the terrain pass shares this footprint with the pump islands.
export const STATION_INNER=3.45, STATION_OUTER=11.45;
const WIDTH=256, HEIGHT=160;
const cache=new Map<number,Spr>();
const [ink,black,iron,steel,chrome,white]=[
  0x301f38,0x19192e,0x493d53,0x748697,0xb7d8d8,0xfff8d7,
].map(rgb);
const [navy,sea,teal,mint,glass,sky]=[
  0x173b4b,0x11666c,0x13aaa7,0x7de3ca,0x3e7087,0x83c1cf,
].map(rgb);
const [rust,copper,umber,cocoa,sand,biscuit,cream]=[
  0x924132,0xe68c4e,0x613333,0x764339,0xcd9363,0xeeb876,0xffe6aa,
].map(rgb);
const [wine,red,paint,coral]=[0x761d36,0xc61d34,0xfa3d2c,0xff7953].map(rgb);
const [bulb,lemon,amber,ice]=[0xfffcdc,0xffe267,0xffab42,0xd7fcfd].map(c=>(rgb(c)&0xfeffffff)>>>0);

function pens(f:ScaledSurface) {
  const d=f.scale,u=1/d;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>f.rect(x,y,w,h,c);
  const poly=(c:Col,...pts:number[])=>f.poly(pts,c);
  function oval(x:number,y:number,a:number,b:number,c:Col){
    for(let i=-b;i<b;i+=u){
      const dx=Math.round(a*d*Math.sqrt(Math.max(0,1-((i+u*.5)/b)**2)))/d;
      r(x-dx,y+i,2*dx,u,c);
    }
  }
  function line(x:number,y:number,a:number,b:number,c:Col,w=1){
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))*d));
    for(let i=0;i<=steps;i++)r(x+(a-x)*i/steps,y+(b-y)*i/steps,w,w,c);
  }
  function sign(name:string,x:number,y:number,k:number,c:Col,shade:Col) {
    drawText(f,name,x+1,y+2,shade,{scale:k,align:'center'});
    drawText(f,name,x,y,c,{scale:k,align:'center'});
  }
  return {r,poly,oval,line,sign,u};
}
type Pens=ReturnType<typeof pens>;

/** Recessed service bay, shutter, tool cabinet and a coupe up on blocks. */
function garage({r,poly,line,oval,sign,u}:Pens) {
  // Whirlybird and stepped parapet above an enamel fascia.
  r(220,48,13,16,ink);r(222,50,9,13,steel);
  oval(226,49,10,7,ink);oval(226,48,8,5,steel);
  for(let x=220;x<233;x+=3)line(x,45,x-1,51,iron);
  r(220,44,12,1,chrome);
  r(149,66,100,83,ink);r(152,72,95,74,sand);
  r(160,77,85,69,cream);r(162,113,84,33,sea);
  r(162,113,84,4,teal);r(162,120,84,2,mint);
  r(245,77,2,69,copper);r(149,142,100,8,iron);
  r(165,85,75,64,ink);r(168,89,69,58,black);
  r(169,96,66,4,iron);r(169,100,66,2,umber);
  r(175,104,17,1,amber);r(213,104,18,1,lemon);
  r(170,108,3,33,iron);r(231,108,3,33,iron);
  for(let i=0;i<4;i++){
    r(167,85+i*4,71,3,steel);r(168,85+i*4,68,1,chrome);
  }
  r(166,99,73,3,iron);r(166,99,73,1,chrome);r(198,100,11,2,ink);
  r(175,117,13,29,wine);r(175,117,13,2,cream);
  for(let y=121;y<144;y+=5){r(175,y,12,3,red);r(177,y,7,u,sand);}
  // A dust-blue car and its split windscreen. The grille catches the sun.
  r(190,138,7,9,steel);r(219,138,7,9,steel);
  r(188,129,9,15,black);r(219,129,9,15,black);
  poly(navy,186,136,188,126,194,123,198,115,217,115,222,123,227,126,229,136);
  poly(steel,194,124,199,114,217,114,222,124);
  poly(black,196,124,200,116,216,116,220,124);
  poly(glass,197,122,200,116,207,116,203,122);
  r(208,115,1,9,steel);r(193,124,29,2,teal);
  poly(sea,189,129,193,125,221,125,226,129);
  r(198,129,19,7,black);r(200,130,15,1,steel);r(200,133,15,1,chrome);
  for(const x of [192,223]){
    oval(x,130,4,4,iron);oval(x,129,3,3,chrome);r(x-1,127,3,1,white);
    r(x-2,134,4,1,amber);
  }
  r(186,137,43,3,steel);r(187,137,40,1,chrome);r(204,137,8,4,black);r(205,138,6,2,sand);
  // Broad painted lettering on the garage, separate from the pump canopy.
  poly(ink,146,69,151,60,172,60,178,54,232,54,238,60,250,60,253,66,253,85,146,85);
  r(155,63,95,18,teal);r(157,65,91,14,sea);
  r(179,57,51,6,teal);r(175,59,59,5,teal);r(178,58,53,1,mint);
  r(156,61,93,1,mint);r(158,80,91,2,cream);
  r(171,62,71,18,sea);
  r(153,83,98,1,red);
  sign('GARAGE',206,64,2,white,navy);
  for(const x of [167,243]){r(x-2,69,5,2,amber);r(x,67,1,6,bulb);}
  // Stack of whitewalls at the outside corner.
  for(let y=142;y>119;y-=7){
    r(235,y,19,7,black);r(236,y+1,17,3,iron);r(238,y+1,12,1,steel);
  }
  oval(231,140,10,11,black);oval(231,140,8,9,steel);
  oval(231,140,7,8,cream);oval(231,140,5,6,ink);
}

function forecourt({r,poly,line,oval,u}:Pens) {
  // The kiosk windows face west. Blinds separate the sky reflection from
  // the darker, item-filled shelves under the awning.
  r(77,81,91,69,ink);r(80,88,84,59,sand);
  r(79,97,86,34,navy);r(80,99,82,27,glass);
  for(let x=81;x<=151;x+=14){
    r(x,99,11,12,sky);r(x,117,10,9,navy);
    poly(chrome,x,105,x+5,99,x+9,99,x,110);
    r(x,122,2,4,copper);r(x+3,120,3,6,red);r(x+8,121,2,5,teal);
    r(x+11,98,2,31,iron);r(x+11,98,u,31,chrome);
  }
  r(79,112,85,2,ink);r(79,126,85,2,steel);
  r(145,96,18,51,ink);r(147,98,14,48,sea);r(148,99,12,26,glass);
  poly(sky,148,116,148,99,160,99,160,103);
  r(147,118,14,2,cream);r(148,127,12,17,teal);
  r(149,120,1,6,chrome);r(144,144,21,3,steel);r(142,147,25,3,iron);
  // Cantilevered canopy with swept-back edge and two steel supports.
  for(const x of [74,133]){
    r(x,82,9,68,ink);r(x+2,86,5,64,red);r(x+2,87,2,59,coral);
    r(x+1,94,7,8,wine);r(x+1,140,7,8,steel);
  }
  poly(ink,57,69,164,72,168,77,158,96,72,96,55,80);
  poly(wine,57,77,164,78,157,94,73,94);
  poly(umber,66,81,161,81,157,89,70,89);
  for(let x=75;x<156;x+=17)line(x,82,x+2,93,rust);
  for(const x of [83,121]){
    r(x,88,20,3,ink);r(x+1,88,18,2,bulb);
  }
  poly(ink,52,61,163,66,169,72,167,84,61,84,52,78);
  poly(paint,55,64,163,68,166,73,165,82,62,82,55,77);
  poly(cream,54,62,164,67,166,70,55,66);
  r(56,73,109,3,wine);r(56,73,109,2,white);
  r(60,79,106,2,red);r(63,81,103,1,coral);
  for(const x of [132,141,150])poly(cream,x,79,x+6,70,x+10,70,x+4,79);
  // Two bulb-topped mechanical pumps with curved hoses and meter dials.
  poly(ink,64,154,70,148,143,148,147,155,64,155);
  r(70,149,74,2,biscuit);r(69,151,77,2,rust);
  for(const x of [89,121]){
    const h=x+11;
    line(h-1,118,h+3,123,black,2);r(h+3,123,2,19,black);
    line(h+3,141,h,144,black,2);line(h,144,h-3,140,black,2);
    r(h,118,3,7,iron);r(h,118,1,7,chrome);
    oval(x,106,7,7,ink);oval(x,106,5,5,red);oval(x,106,4,4,bulb);
    poly(paint,x-3,107,x,103,x+3,107,x,109);
    r(x-9,112,18,37,ink);r(x-7,114,14,34,red);
    r(x-6,124,10,22,paint);r(x-5,125,2,20,coral);
    r(x-10,111,20,17,ink);r(x-8,112,16,14,paint);
    r(x-7,115,14,8,cream);r(x-5,117,10,4,black);
    for(let dx=-4;dx<=2;dx+=3)r(x+dx,118,1,2,chrome);
    r(x-9,127,18,2,chrome);oval(x,136,4,4,wine);oval(x,136,3,3,cream);
    r(x-2,135,4,2,teal);r(x-10,146,20,4,ink);r(x-8,146,16,1,chrome);
  }
}

function pylon({r,poly,oval,line,sign}:Pens) {
  // A pair of tapering legs carry the red enamel badge and arrow.
  poly(ink,31,151,38,33,50,33,57,151);
  poly(sea,34,150,39,43,48,43,54,150);
  poly(teal,34,150,40,44,43,44,42,150);
  line(40,56,35,147,mint);
  r(30,145,28,8,ink);r(32,146,24,3,steel);r(31,146,23,1,chrome);
  for(let i=0;i<3;i++){
    const x=70+i*5,y=16+i*7;
    poly(ink,x,y,100+i*2,y-2,96+i*2,y+4,x,y+7);
    poly(coral,x,y+1,98+i*2,y,95+i*2,y+3,x,y+5);
  }
  oval(43,32,42,26,ink);oval(43,32,40,24,teal);oval(43,32,38,22,white);
  oval(43,32,37,21,wine);oval(43,31,35,19,red);
  oval(43,27,30,14,paint);
  sign('GAS',43,21,3,bulb,wine);
  // The starburst sits proud of the sign rim.
  poly(ink,14,0,18,14,14,28,10,14);
  poly(ink,0,14,14,10,28,14,14,18);
  poly(amber,14,2,17,14,14,26,11,14);
  poly(lemon,2,14,14,11,26,14,14,17);
  oval(14,14,3,3,bulb);
  r(20,59,39,14,ink);r(22,61,36,10,sea);
  poly(ink,49,53,71,66,49,79);poly(teal,51,57,67,66,51,75);
  r(24,62,29,1,mint);
  for(let i=0;i<6;i++)oval(27+6*i,66,1.5,1.5,lemon);
  // Split rail fence either side of the driveway.
  for(const x of [1,71]){
    for(const y of [136,144]){
      r(x-2,y,16,4,umber);r(x-1,y,14,1,biscuit);
    }
    for(const dx of [0,8]){
      r(x+dx,132,4,25,ink);r(x+dx,132,3,22,rust);r(x+dx,132,1,21,copper);
      r(x+dx,131,3,2,sand);
    }
  }
}

function station(density:1|2) {
  const prior=cache.get(density);
  if(prior)return prior;
  const fb=new FB(WIDTH*density,HEIGHT*density);
  const p=pens(new ScaledSurface(fb,density));
  p.poly(cocoa,0,156,22,146,246,143,256,152,132,158,23,159);
  p.poly(umber,1,156,32,150,236,145,252,151,142,155,60,157);
  p.poly(iron,142,151,173,146,227,146,236,151);
  garage(p);
  forecourt(p);
  pylon(p);
  const art:Spr={w:fb.w,h:fb.h,data:fb.data,density};
  art.mip=halve(art);
  art.mip.mip=halve(art.mip);
  art.mip.mip.mip=halve(art.mip.mip);
  cache.set(density,art);
  return art;
}

// Once the cap leaves its support a lull cannot teleport it to the other
// fence. Record the initial direction per camera and release it on a new pass.
const gusts=new WeakMap<FB,{i:number,dir:number,distance:number}>();
function hubcap(fb:FB,s:Seg,left:number,unit:number,distance:number,wind:number,haze:Col,fog:number) {
  let gust=gusts.get(fb);
  if(!gust||gust.i!==s.i||distance>gust.distance+1){
    gust={i:s.i,dir:wind<0?-1:1,distance};
    gusts.set(fb,gust);
  }
  gust.distance=distance;
  const dir=gust.dir;
  const t=Math.max(0,Math.min(1,(150-distance)/74));
  const roll=t+dir*wind*.34*t*(1-t);
  const tip=Math.max(0,Math.min(1,(76-distance)/19));
  // A short bounce on the lip, then one small wobble as it settles.
  const lift=3.5*Math.max(0,1-((roll-.48)/.12)**2);
  const cx=left+(42+dir*(roll-.5)*39)*unit;
  const ground=s.Y1-unit;
  const bottom=ground-lift*unit;
  const radius=9.4*unit;
  const flat=tip<.72?Math.cos(1.34*tip/.72):.23+.14*Math.sin(Math.PI*(tip-.72)/.28);
  const cy=bottom-radius*flat;
  if(cx-radius>=fb.w||cx+radius<0)return;
  const c=(v:Col)=>mix(v,haze,fog);
  function oval(x:number,y:number,w:number,h:number,colour:Col) {
    const a=radius*w,b=Math.max(.56,radius*h);
    const top=Math.max(0,Math.ceil(y-b-.5)),end=Math.min(fb.h,Math.ceil(y+b-.5));
    for(let j=top;j<end;j++){
      const dx=a*Math.sqrt(Math.max(0,1-((j+.5-y)/b)**2));
      fb.hline(j,Math.ceil(x-dx-.5),Math.ceil(x+dx-.5),colour);
    }
  }
  oval(cx-unit,ground,1.1,.18,c(umber));
  oval(cx,cy,1,flat,c(black));oval(cx,cy,.85,flat*.86,c(white));
  oval(cx,cy,.72,flat*.71,c(steel));oval(cx,cy,.44,flat*.43,c(chrome));
  const a=dir*roll*39/9.4;
  for(let i=0;i<5;i++){
    const angle=a+i*2*Math.PI/5;
    oval(cx+.59*radius*Math.sin(angle),cy-.59*radius*flat*Math.cos(angle),.14,.16*flat,c(ink));
  }
  // A single solar glint turns with the brightest part of the chrome rim.
  const glint=1-Math.min(1,Math.abs(roll-.81)*11);
  oval(cx-.08*radius,cy-.21*radius*flat,.34,.19*flat,c(ice));
  if(glint>0){
    const x=cx-.59*radius,y=cy-.65*radius;
    oval(x,y,.62*glint,.11,c(bulb));oval(x,y,.13,.8*glint,c(bulb));
  }
}

/** One landmark in the normal depth pass, in front of the distant mesas. */
export function drawDesertStation(fb:FB,s:Seg,density:1|2,tint:number[],fog:number,haze:Col,distance:number,wind:number) {
  const left=s.X1+s.W1*STATION_INNER,right=s.X1+s.W1*STATION_OUTER;
  if(left>=fb.w||right<0||s.W1<=0)return;
  const unit=(right-left)/WIDTH;
  let art=station(density),size=unit/density;
  while(art.mip&&size<.6){art=art.mip;size*=2;}
  fb.blit(art,(left+right)/2,s.Y1,size,{tr:tint[0],tg:tint[1],tb:tint[2],fog,fogCol:haze});
  hubcap(fb,s,left,unit,distance,wind,haze,fog);
}
