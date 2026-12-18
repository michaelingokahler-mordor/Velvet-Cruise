import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

const cache=new Map<number,Spr>();

/** One shared axle line and hitch point throughout the five frames of the salute. */
export function goldCoach(pose:number,density:1|2):Spr {
  const phase=Math.min(4,Math.max(0,Math.round(pose)||0)),key=phase*2+density;
  let art=cache.get(key);
  if(!art){
    const target=new FB(224*density,112*density);
    paint(new ScaledSurface(target,density),phase);
    art={w:target.w,h:target.h,data:target.data,density};
    art.mip=halve(art);
    art.mip.mip=halve(art.mip);
    cache.set(key,art);
  }
  return art;
}

const [black,ink,soot,umber,hide,sienna,clay,copper,straw,ivory]=[
  0x170f20,0x28192a,0x493042,0x623338,0x853c2c,0xa95736,0xc87647,0xe29d60,0xf5c78b,0xffedc4,
].map(rgb);
const [port,wine,red,scarlet,flare,brass,gold]=[
  0x55182a,0x971d31,0xcb1d2c,0xf6382c,0xff7546,0xc57d30,0xffc247,
].map(rgb);
const [night,navy,sea,teal,sky,steel,tin,linen]=[
  0x182137,0x23415a,0x28688a,0x4498aa,0x91cfcd,0x726775,0xb6aaa5,0xe7d7b4,
].map(rgb);
const lit=(hex:number)=>(rgb(hex)&0xfeffffff)>>>0;
const [fire,amber,light]=[0xff8f26,0xffd24b,0xfff8cf].map(lit);

function paint(f:ScaledSurface,phase:number):void {
  const d=f.scale,u=1/d;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>f.rect(x,y,w,h,c);
  const p=(c:Col,...v:number[])=>f.poly(v,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1){
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))*d));
    for(let i=0;i<=n;i++)r(x+(a-x)*i/n,y+(b-y)*i/n,t,t,c);
  }
  function oval(x:number,y:number,a:number,b:number,c:Col){
    for(let j=-b;j<b;j+=u){
      const dx=Math.round(a*d*Math.sqrt(1-((j+u*.5)/b)**2))/d;
      r(x-dx,y+j,dx*2,u,c);
    }
  }

  // The far side of the team is a pale roan. The chestnut in front
  // stands a half stride back, with its weight on the near foreleg.
  function horse(x:number,y:number,near:boolean){
    const [shade,coat,warm,rim]=near?[umber,sienna,clay,copper]:[steel,tin,linen,ivory];
    const mane=near?ink:soot;
    const poly=(c:Col,...v:number[])=>p(c,...v.map((q,i)=>q+(i%2?y:x)));
    const l=(a:number,b:number,e:number,g:number,c:Col,t=1)=>line(x+a,y+b,x+e,y+g,c,t);
    const dot=(a:number,b:number,w:number,h:number,c:Col)=>r(x+a,y+b,w,h,c);
    // Tail, barrel and the two legs seen beyond it.
    poly(mane,69,21,79,22,85,28,88,45,94,55,87,52,81,43,78,33);
    poly(soot,79,24,84,29,86,44,89,50,83,42);
    l(85,38,92,48,umber);
    function leg(hind:boolean,front:boolean,knee:number,hoof:number){
      const a=hind?(front?67:74):(front?31:39);
      const thigh=front?coat:shade, shin=front?shade:mane;
      const bend=hind?knee-3:knee;
      poly(shin,a-6,32,a+5,30,a+5,39,bend+3,47,knee+2,51,knee-2,52,bend-2,48,a-5,42);
      poly(thigh,a-5,30,a+4,30,a+2,39,bend+2,46,knee,50,bend-2,46,a-4,40);
      poly(shin,knee-2,49,knee+2,49,hoof+1,60,hoof+2,63,hoof-2,65,hoof-3,62);
      if(front)l(knee-1,50,hoof-2,59,warm);
      if(front!==hind)poly(linen,hoof-2,57,hoof+1,58,hoof+2,63,hoof-3,64);
      poly(black,hoof-3,62,hoof+1,62,hoof+2,65,hoof+1,67,hoof-6,67,hoof-6,65);
      dot(hoof-4,64,3,1,steel);
    }
    leg(false,false,39,near?43:37);
    leg(true,false,80,near?82:78);
    poly(shade,22,20,34,17,50,20,67,16,75,18,80,24,78,35,73,40,61,40,51,43,36,41,26,38);
    poly(coat,24,19,33,17,49,19,68,16,76,19,78,24,73,32,63,33,52,39,38,39,29,35);
    poly(warm,34,19,50,20,65,17,59,25,48,30,38,28);
    poly(warm,65,19,70,17,75,20,77,24,72,22,64,25);
    l(39,19,50,20,rim);l(53,19,68,16,rim);
    leg(true,true,72,near?66:68);
    poly(coat,61,26,68,22,75,24,74,34,69,40,64,38,60,32);
    poly(warm,66,23,71,22,74,25,71,30,65,33,62,31);
    poly(shade,73,33,71,39,70,44,66,38);
    leg(false,true,near?29:27,near?29:24);
    poly(coat,24,25,34,20,40,27,34,39,30,43,26,38);
    poly(warm,25,27,30,25,33,32,30,38,27,36);

    // Poll, jaw, muzzle and ears are separate angular planes.
    poly(mane,14,7,18,3,26,5,39,17,42,21,30,23,22,15);
    poly(shade,13,9,21,5,29,12,35,25,27,32,22,28,21,21,14,15);
    poly(coat,15,7,21,5,28,11,32,19,25,25,20,17,14,15);
    poly(warm,18,6,22,7,27,13,25,20,21,14);
    for(const [a,b] of [[22,6],[25,8],[28,11],[30,14]])poly(mane,a,b,a+4,b+2,a+6,b+8,a+1,b+4);
    poly(mane,10,6,10,-1,15,3,15,7);
    poly(mane,16,6,20,-2,21,3,20,7);
    poly(warm,11,1,14,5,11,6);poly(warm,17,5,20,0,19,5);
    poly(mane,0,22,6,13,11,5,18,4,22,10,19,17,14,19,7,27,2,26);
    poly(coat,1,21,8,12,11,6,18,5,20,11,17,16,13,17,5,25);
    poly(warm,5,18,11,7,14,6,11,14,7,19);
    poly(shade,15,11,18,10,18,15,14,17,11,16);
    if(near)poly(ivory,10,7,13,7,10,13,5,21,3,21,7,13);
    poly(mane,0,21,4,19,9,22,6,27,2,27,0,25);
    dot(1,22,2,1,steel);dot(4,24,4,1,hide);
    dot(11,10,3,2,black);dot(12,10,1,1,ivory);
    poly(mane,10,5,18,4,17,7,12,7,8,10);
    // Brass studded harness, traces and breast collar.
    l(16,6,8,22,black);l(7,15,15,18,ink);l(3,18,9,21,black,2);
    l(16,6,8,21,clay,u);dot(8,20,2,2,gold);
    l(24,22,30,15,ink,3);l(24,22,27,34,ink,3);
    l(25,21,30,16,brass);l(24,23,27,33,straw);
    l(27,30,58,30,ink,2);l(58,30,76,27,ink,2);
    l(43,20,44,40,umber,3);l(44,20,45,39,ink);
    l(62,18,64,30,ink,2);l(62,18,63,28,brass,u);
    for(const [a,b] of [[28,18],[25,24],[28,30],[44,30],[63,29],[75,27]])dot(a,b,2,2,gold);
  }

  // Contact patches fall under the hooves and both sets of wheels.
  p(umber,9,101,44,97,195,98,222,105,207,110,164,111,125,112,86,112,40,109,17,106);
  oval(132,105,84,4,ink);oval(61,106,32,2,ink);
  horse(3,34,false);
  line(12,55,63,55,ink);line(63,55,104,45,ink);
  line(38,64,120,75,umber,3);line(38,64,120,75,brass);

  function wheel(x:number,y:number,b:number,back=false){
    const a=b-1;
    // Leave open air between spokes. The far wheel shows through.
    for(let i=0;i<12;i++){
      const q=i*Math.PI/6,dx=Math.sin(q)*(a-1),dy=Math.cos(q)*(b-1);
      line(x,y,x+dx,y+dy,back?ink:umber,back?1:2);
      if(!back)line(x,y,x+dx,y+dy,i%3===0?gold:brass);
    }
    for(let j=-b;j<b;j+=u){
      const edge=(t:number)=>Math.round(d*(a-t)*Math.sqrt(Math.max(0,1-((j+u*.5)/(b-t))**2)))/d;
      const out=edge(0),inside=edge(3),trim=edge(1);
      for(const sign of [-1,1]){
        r(x+(sign<0?-out:inside),y+j,out-inside,u,black);
        if(!back&&trim>inside)r(x+(sign<0?-trim:inside),y+j,trim-inside,u,j<0?copper:hide);
      }
    }
    oval(x,y,5,5,ink);oval(x,y,4,4,back?umber:red);
    oval(x,y,2,2,back?soot:gold);if(!back)r(x-1,y-2,2,1,ivory);
  }
  wheel(113,90,13,true);wheel(180,87,16,true);
  // Forged frame, back boot and a suspended passenger step.
  p(ink,104,70,207,69,219,72,215,83,108,84);
  r(111,79,104,4,umber);r(109,79,104,1,brass);
  line(115,82,123,95,ink,4);line(202,82,191,91,ink,4);
  line(148,81,146,91,ink,2);line(166,81,168,91,ink,2);
  r(143,90,29,4,ink);r(143,90,28,1,gold);r(145,91,25,1,sienna);
  p(black,198,57,215,60,220,68,216,78,201,78);
  p(hide,200,58,214,61,218,67,214,74,200,74);
  line(202,61,217,66,copper);r(210,60,2,15,ink);r(210,67,2,2,gold);

  // The curved scarlet body has a recessed half-glazed door. The dark end
  // panel and the front wheel offset show the depth of the coach box.
  p(ink,127,35,198,33,207,39,208,60,202,75,190,81,139,81,126,72,122,57);
  p(port,189,37,199,35,205,40,206,60,201,73,192,77);
  p(wine,198,39,204,41,204,59,200,69,196,63);
  p(wine,128,39,195,37,198,56,192,72,181,79,142,79,129,70,124,56);
  p(scarlet,129,39,193,38,195,56,190,70,181,75,141,75,130,68,126,56);
  p(red,127,56,195,55,190,69,184,72,137,72,131,69);
  line(127,56,195,55,gold,2);line(130,68,141,75,brass);line(141,75,181,75,gold);
  line(181,75,190,69,brass);line(195,56,204,58,brass);
  for(const [x,w] of [[129,17],[150,20],[174,17]]){
    r(x-1,40,w+2,16,port);r(x,41,w,14,brass);r(x+1,42,w-2,13,night);
    p(navy,x+2,44,x+w-2,43,x+w-4,49,x+2,53);
    p(sea,x+3,44,x+9,43,x+4,50);
    p(wine,x+w-7,42,x+w-1,42,x+w-1,54,x+w-4,52,x+w-4,48);
    line(x+w-6,42,x+w-4,47,red);r(x+w-4,48,3,1,gold);
    r(x,54,w,1,straw);r(x,41,w,1,gold);
  }
  for(const x of [132,174]){
    r(x,59,15,8,wine);r(x,59,14,7,brass);r(x+1,60,12,5,scarlet);
    r(x+4,61,6,1,flare);r(x+6,63,3,1,gold);
  }
  r(147,39,2,38,port);r(171,39,2,38,port);
  r(149,57,22,20,brass);r(150,58,20,18,wine);r(151,59,18,15,red);
  r(150,60,4,2,ink);r(150,60,3,1,ivory);
  // Gold postal star on the door.
  p(gold,160,59,163,66,159,68,157,66);
  p(gold,153,64,167,64,160,69);
  p(gold,158,66,162,66,155,72);
  p(gold,162,66,158,66,165,72);
  r(159,64,2,2,ivory);r(154,77,12,1,ink);
  // Roof rails and strapped steamer trunks.
  p(ink,121,37,130,32,194,30,205,34,207,38,129,41,122,40);
  p(soot,124,36,131,33,193,31,202,34,188,36,134,37);
  line(124,38,199,36,gold,2);line(199,36,205,37,brass);
  for(const [x,y,w,c] of [[136,24,19,hide],[153,19,26,umber],[179,23,17,navy]]){
    r(x,y,w,34-y,ink);r(x+1,y+1,w-2,32-y,c);
    r(x+1,y+1,w-3,2,c===navy?teal:clay);
    r(x,y+5,w,1,ink);
    for(const dx of [3,w-6]){r(x+dx,y,2,34-y,ink);r(x+dx,y+5,2,2,brass);}
    r(x+(w>>1)-2,y+5,4,2,gold);
  }
  r(132,32,69,2,ink);r(132,32,68,1,copper);
  for(const x of [132,146,163,181,199])r(x,30,2,6,ink);

  // Coachman's bench and the footboard above the front axle.
  p(ink,99,53,128,53,132,73,110,76,104,69);
  r(102,54,24,8,hide);r(102,54,25,2,copper);
  r(96,68,28,5,ink);r(96,68,28,1,brass);
  p(ink,112,50,125,50,124,57,111,58,108,67,103,67,102,55);
  p(navy,113,51,124,52,119,55,107,57,105,63,104,56);
  line(106,55,118,52,sea);
  r(102,59,6,8,umber);r(99,65,10,3,black);r(102,59,6,1,copper);
  r(110,46,16,9,ink);r(110,48,14,3,hide);r(117,48,3,3,gold);
  p(night,108,46,111,35,118,32,124,34,127,48,120,50,109,48);
  p(teal,109,45,112,36,116,34,118,43,116,48,110,47);
  p(umber,116,35,123,35,124,48,117,48);
  r(118,40,1,2,gold);r(118,44,1,2,gold);
  p(navy,111,35,116,39,109,47,102,48,99,44,107,43);
  line(110,37,105,43,sky,2);r(102,43,6,3,sea);r(100,43,4,4,straw);
  // Reins run to the bits, below the raised hand.
  horse(20,41,true);
  line(28,62,71,56,black);line(71,56,101,46,black);
  line(29,63,72,58,umber);line(72,58,101,47,umber);
  line(48,73,107,76,ink,3);line(49,73,106,76,copper);r(91,74,2,3,gold);
  r(99,44,4,3,copper);r(99,44,3,1,ivory);

  // Hair, face in three-quarter profile, moustache and neckerchief.
  oval(116,28,6,7,ink);
  p(copper,111,24,119,23,119,30,116,34,111,33,108,30);
  r(110,25,6,5,straw);r(109,29,3,2,ivory);r(111,26,2,2,black);
  r(117,27,2,3,clay);r(119,28,2,4,umber);
  p(ink,109,31,112,29,116,31,114,32,112,31);
  p(ink,109,31,113,30,109,33);
  r(112,33,6,2,hide);p(red,109,34,120,33,117,37,112,38);
  line(110,34,116,35,flare);p(scarlet,118,35,126,36,122,39,117,37);

  // Reach to the brim, then lift with a bent elbow. The wrist follows
  // the tilted brim and the other hand stays on the reins.
  const [hx,hy,tilt,elbowX,elbowY]=[
    [115,24,0,127,34],[114,21,1,128,32],[111,17,2,127,29],
    [107,14,3,125,26],[103,12,4,122,23],
  ][phase];
  const handX=hx+8,handY=hy+Math.round(.7*tilt);
  line(121,36,elbowX,elbowY,ink,5);line(elbowX,elbowY,handX,handY,ink,5);
  line(121,36,elbowX,elbowY,sea,4);line(elbowX,elbowY,handX+1,handY+2,teal,3);
  line(121,36,elbowX,elbowY,sky);line(elbowX,elbowY,handX+1,handY+3,sky);
  r(handX,handY+2,5,3,linen);r(handX,handY+3,5,1,sea);
  const hat=(c:Col,...v:number[])=>p(c,...v.map((q,i)=>i%2?hy+q+v[i-1]*tilt/12:hx+q));
  hat(ink,-8,-1,-6,-8,-3,-9,2,-8,6,-9,8,-1);
  hat(copper,-7,-1,-5,-7,-2,-8,2,-7,5,-8,7,-1);
  hat(straw,-6,-3,-5,-7,-1,-7,-2,-3);
  hat(umber,-7,-3,7,-3,7,-1,-7,-1);
  hat(ink,-13,-3,-8,-1,8,-1,13,-4,12,0,7,2,-9,2,-13,0);
  hat(gold,-12,-3,-7,-2,7,-2,12,-4,11,-1,6,0,-8,0,-12,-1);
  r(handX,handY,4,3,copper);r(handX,handY,3,1,ivory);
  for(const x of [126,199]){
    r(x-2,42,7,12,ink);r(x-1,44,5,7,fire);r(x,44,3,6,light);
    r(x-2,43,7,1,gold);r(x-2,51,7,1,brass);r(x,40,3,2,amber);
  }
  wheel(123,94,14);wheel(190,91,17);
}
