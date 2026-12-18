import { FB, halve, rgb, rgbc, mix, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import type { Seg } from './track';
import { SPR_S, SEG_LEN, DRAW_DIST } from './config';
import { halfGauge, engineStart, tankStop, railHeight } from './gold-rush';

type Kind='hoist'|'engine'|'tower'|'tank'|'points'|'buffer';
const size={hoist:[224,156],engine:[288,96],tower:[136,200],tank:[136,200],points:[48,64],buffer:[110,58]};
const cache=new Map<string,Spr>();

const [shadow,mist,vapour]=[0x835968,0xc99485,0xffdbac].map(rgb);
/** Scale is already in screen pixels per logical pixel, independent of the mip. */
function steam(fb:FB,x0:number,base:number,scale:number,time:number,fog:number,haze:Col) {
  const y0=base-(size.engine[1]-5)*scale;
  if(x0+scale*112<0||x0-scale*22>fb.w||scale<.035)return;
  // A small fixed jet joins the first moving puff to the stack even at
  // the end of an exhaust stroke. The moving edges are drawn behind the rim.
  const source=mix(shadow,haze,fog);
  fb.poly([x0-6*scale,y0+4*scale,x0-4*scale,y0-8*scale,
    x0+2*scale,y0-17*scale,x0+7*scale,y0-9*scale,x0+5*scale,y0+4*scale],source);
  const cycle=time*1.93;
  for(let i=4;i>=0;i--){
    const t=(i+cycle%1)/5,phase=2.4*(Math.floor(cycle)-i);
    const x=x0+(5*t+93*t*t+4*t*Math.sin(phase))*scale;
    const y=y0-(3+84*t)*scale;
    const radius=scale*(7+18*t)*Math.min(1,(1-t)*5);
    if(radius<.65)continue;
    const shade=mix(mix(shadow,mist,t*.86),haze,fog);
    const fill=mix(mix(mist,vapour,.19+t*.44),haze,fog);
    const rim=mix(vapour,haze,fog);
    // Offset lobes give each pulse a dark underside and a curling sunlit lip.
    const lobe=(a:number,b:number,w:number,h:number,c:Col)=>{
      const u=x+a*radius,v=y+b*radius,rx=w*radius,ry=h*radius;
      fb.poly([u-rx,v-ry*.25,u-rx*.57,v-ry,u+rx*.48,v-ry,u+rx,v-ry*.36,
        u+rx,v+ry*.37,u+rx*.48,v+ry,u-rx*.54,v+ry,u-rx,v+ry*.34],c);
    };
    const lean=.18*Math.sin(phase+t);
    lobe(-.43,.09,.69,.67,shade);lobe(.36,.14,.72,.68,shade);
    lobe(lean,-.28,.8,.69,fill);lobe(-.65,-.13,.53,.42,fill);
    lobe(.69,lean,.55,.44,fill);lobe(lean-.12,-.84,.44,.17,rim);
    lobe(-.73,-.48,.29,.12,rim);
  }
}

export function goldRail(kind:Kind,density:1|2):Spr {
  const key=kind+density;
  let art=cache.get(key);
  if(!art){
    const [w,h]=size[kind],fb=new FB(w*density,h*density);
    const pen=new RailYard(fb,density);
    if(kind!=='engine')pen.ground();
    pen[kind]();
    art={w:fb.w,h:fb.h,data:fb.data,density};
    art.mip=halve(art);
    art.mip.mip=halve(art.mip);
    cache.set(key,art);
  }
  return art;
}

const [black,ink,soot,umber,cedar,ironwood,clay,copper,sand,cream]=[
  0x160f20,0x281e2d,0x412c39,0x603839,0x844638,0x9f583f,0xbe7044,0xe29a55,0xf4c885,0xffedc4,
].map(rgb);
const [night,blue,slate,zinc,steel,silver,teal,sea]=[
  0x172038,0x263552,0x455065,0x657582,0x8c9fa7,0xc5cbbc,0x20616a,0x359397,
].map(rgb);
const [wine,rust,red,scarlet,brass,gold]=[0x581e32,0x862b27,0xc43429,0xf65830,0xc1782b,0xffc247].map(rgb);
const lit=(hex:number)=>(rgb(hex)&0xfeffffff)>>>0;
const [fire,amber,light]=[0xff8a26,0xffd24b,0xfffacb].map(lit);

class RailYard extends ScaledSurface {
  private p(c:Col,...points:number[]){this.poly(points,c);}
  private line(x:number,y:number,a:number,b:number,c:Col,t=1){
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))*this.scale));
    for(let i=0;i<=n;i++)this.rect(x+(a-x)*i/n,y+(b-y)*i/n,t,t,c);
  }
  private oval(x:number,y:number,a:number,b:number,c:Col){
    const d=this.scale,u=1/d;
    for(let j=-b;j<b;j+=u){
      const dx=Math.round(a*d*Math.sqrt(1-((j+u*.5)/b)**2))/d;
      this.rect(x-dx,y+j,dx*2,u,c);
    }
  }
  private beam(x:number,y:number,a:number,b:number,t=4,face=ironwood){
    this.line(x,y,a,b,ink,t);this.line(x,y,a,b,face,t-1);
    this.line(x,y,a,b,t>=4?copper:cedar);
    for(const [u,v] of [[x,y],[a,b]])this.rect(u+1,v+1,1,1,sand);
  }
  private ladder(x:number,y:number,b:number){
    for(let j=y+2;j<b;j+=5){
      this.rect(x,j,8,2,ink);this.rect(x,j,8,1,steel);
    }
    for(const a of [x-1,x+7]){
      this.rect(a,y,2,b-y,night);this.rect(a,y,1,b-y,silver);
    }
  }
  private lantern(x:number,y:number){
    this.rect(x-1,y-2,3,3,ink);this.rect(x-3,y,7,9,ink);
    this.rect(x-2,y+1,5,6,fire);this.rect(x-1,y+1,3,5,light);
    this.rect(x-4,y,9,1,brass);this.rect(x-2,y+7,5,1,brass);
  }
  private wheel(x:number,y:number,r:number,drive=false){
    this.oval(x,y,r,r,black);
    this.oval(x,y,r-1,r-1,drive?copper:zinc);
    this.oval(x,y,r-2,r-2,drive?rust:soot);
    this.oval(x,y,r-3,r-3,ink);
    const count=r<10?8:12;
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count;
      const endX=x+Math.sin(a)*(r-2),endY=y+Math.cos(a)*(r-2);
      this.line(x,y,endX,endY,drive?red:slate,r>9?2:1);
      if(r>9)this.line(x,y,endX,endY,drive?scarlet:steel);
    }
    this.oval(x,y,Math.ceil(r*.32),Math.ceil(r*.32),drive?wine:night);
    this.oval(x,y,Math.ceil(r*.2),Math.ceil(r*.2),drive?gold:silver);
    this.rect(x-1,y-1,2,2,ink);
  }
  ground(){
    const {w,h}=this,b=h-5;
    this.p(umber,1,b,18,b-6,w-25,b-6,w-2,b,w-10,b+2,w*.68,h,w*.24,h,14,h-2);
    this.p(soot,6,b,33,b-6,w-33,b-5,w-7,b,w-28,h-2,30,h-2);
    for(let i=0;i<18;i++){
      const x=8+(i*31)%(w-24),y=h-1-i*7%5;
      if(this.target.data[(y*this.target.w+x)*this.scale])
        this.rect(x,y,3+i%5,1,i%4===0?copper:cedar);
    }
  }
  private rail(x:number,y:number,w:number){
    for(let i=x+1;i<x+w-9;i+=12){
      this.p(ink,i+3,y-2,i+8,y-2,i+5,y+7,i-1,y+7);
      this.rect(i,y+5,4,1,ironwood);
    }
    this.rect(x,y,w,4,night);this.rect(x,y,w,1,silver);this.rect(x+1,y+2,w-2,1,zinc);
  }
  private ore(x:number,y:number,w:number){
    this.p(ink,x,y,x+w*.25,y-8,x+w*.66,y-10,x+w,y-2,x+w,y);
    for(let i=0;i<18;i++){
      const k=(i*17%29)/29,a=x+5+(w-12)*k,b=y-1-Math.sin(k*Math.PI)*(3+i%5);
      const c=[zinc,cedar,slate,soot][i%4];
      this.p(c,a-3,b+3,a-2,b-2,a+1,b-3,a+4,b,a+4,b+3);
      this.line(a-2,b-2,a+1,b-3,i%4===0?gold:i%3===0?copper:steel);
    }
  }

  points(){
    const r=this.rect.bind(this);
    r(10,55,30,6,black);r(13,55,24,2,zinc);
    r(17,11,6,46,ink);r(18,13,2,38,steel);
    this.p(ink,10,57,18,40,22,40,30,57);
    this.line(20,46,37,28,ink,4);this.line(20,46,37,28,steel,2);
    this.oval(38,28,4,4,black);this.oval(20,14,12,12,ink);
    this.oval(20,14,10,10,cream);this.oval(20,14,8,8,red);
    r(17,8,6,2,scarlet);
  }

  buffer(){
    for(const x of [14,86]){
      this.beam(x,22,x-7,50,7,umber);this.beam(x,22,x+7,50,7);
      this.rect(x-8,50,22,6,black);this.rect(x-8,50,22,2,zinc);
    }
    this.rect(5,15,100,21,ink);this.rect(7,17,96,16,red);
    for(let i=8;i<95;i+=24)this.p(cream,i,33,i+11,17,i+22,17,i+11,33);
    this.rect(41,32,28,6,black);this.lantern(55,6);
  }

  engine(){
    const r=this.rect.bind(this),p=this.p.bind(this),line=this.line.bind(this);
    const oval=this.oval.bind(this),wheel=this.wheel.bind(this);
    // Riveted ore wagon, sprung axles and drawbar.
    r(221,84,38,5,ink);r(222,85,23,1,copper);r(229,83,6,6,slate);
    for(const x of [245,272])wheel(x,89,7);
    this.ore(236,57,47);
    p(black,232,54,286,54,279,83,239,83);
    p(slate,235,57,283,57,277,80,242,80);
    p(blue,235,57,245,58,249,81,242,80);
    for(const y of [62,70,78]){r(240,y,39,2,night);r(241,y,38,1,zinc);}
    for(const [x,a] of [[236,242],[246,250],[270,268],[282,276]]){
      line(x,56,a,80,ink,3);line(x,57,a,79,steel);
      for(const y of [60,69,76])r(x+(y-56)*(a-x)/24+1,y,1,1,sand);
    }
    r(232,54,54,4,night);r(232,54,54,1,silver);
    r(237,81,45,5,ink);r(237,81,45,2,ironwood);
    p(brass,257,64,263,69,257,75,251,69);p(gold,257,65,262,69,257,72,253,69);

    // Low water tender behind the cab. The filler neck is a separate
    // opening above the tank, forward of the loaded ore hopper.
    r(163,81,75,7,black);r(168,82,70,2,steel);
    for(const x of [188,218])wheel(x,88,8);
    r(178,52,52,31,black);r(180,54,48,25,teal);
    r(181,55,46,3,sea);r(181,71,46,6,blue);
    r(178,78,52,2,brass);r(182,59,42,1,copper);r(182,74,42,1,copper);
    for(const x of [183,189,217,223])for(const y of [62,70])r(x,y,1,1,silver);
    this.p(sand,195,68,203,61,211,68,203,73);r(196,67,14,2,cream);
    r(196,46,18,9,ink);r(197,47,15,6,zinc);r(199,47,4,6,steel);
    r(194,44,22,5,black);r(195,46,20,1,brass);

    // Cab in oxblood paint. The engine crew is silhouetted against the firebox.
    r(122,22,51,54,black);r(125,24,46,46,wine);r(127,26,41,40,red);
    r(130,53,36,13,rust);r(132,54,32,1,gold);r(132,64,32,1,brass);
    for(const x of [128,149]){
      r(x,29,18,22,ink);r(x+1,30,16,20,brass);
      r(x+2,31,14,18,fire);r(x+3,31,12,14,amber);r(x+4,31,10,9,light);
      r(x+2,35,14,2,ink);r(x+8,31,2,5,ink);
    }
    oval(156,41,3,4,soot);r(153,37,7,3,ink);r(151,39,9,1,ink);
    p(ink,151,49,152,45,157,43,163,46,164,50);
    r(126,50,43,2,copper);r(125,25,46,2,gold);
    p(ink,117,21,124,16,166,15,178,19,179,25,118,25);
    p(slate,119,20,126,17,166,16,176,20);
    line(123,18,166,16,steel);r(118,21,60,2,night);r(120,23,57,1,copper);
    r(174,35,2,40,ink);r(174,35,1,40,copper);r(171,43,5,2,ink);
    r(172,61,6,3,ink);r(172,69,7,3,zinc);
    // Locomotive number on a lined cab panel.
    r(139,57,3,6,gold);r(138,58,2,1,gold);
    for(const x of [145,153]){
      r(x,57,6,1,gold);r(x+4,58,2,2,gold);r(x+2,60,2,3,gold);
    }

    // Brass steam and sand domes, whistle and the bell cradle.
    for(const [x,t] of [[69,27],[106,23]]){
      oval(x,t,9,6,ink);r(x-9,t,18,15,ink);
      oval(x,t,7,5,brass);r(x-7,t,14,12,brass);
      r(x-5,t-2,6,12,gold);r(x-4,t-3,2,9,cream);r(x+4,t,3,11,cedar);
      r(x-10,t+7,20,4,ink);r(x-9,t+7,18,1,gold);
    }
    r(115,14,3,24,ink);r(115,14,1,19,gold);r(114,12,5,6,brass);r(114,12,4,2,cream);
    line(80,34,84,22,ink,2);line(89,22,94,34,ink,2);r(82,22,10,2,brass);
    p(gold,85,24,89,24,90,29,93,31,81,31,84,29);r(86,31,2,2,copper);
    // Diamond stack, brass rim and spark arrestor.
    p(black,29,9,60,9,60,15,52,24,52,41,37,41,37,24,29,15);
    p(blue,31,13,58,13,50,23,50,39,39,39,39,23);
    p(zinc,33,13,41,14,43,23,43,36,40,36,40,23);
    r(38,23,14,2,brass);r(39,24,8,1,gold);
    p(ink,28,10,32,5,55,5,61,10,61,13,28,13);
    r(29,9,31,2,copper);r(31,9,15,1,cream);r(33,6,22,1,zinc);

    // Cylindrical boiler in midnight blue, with reflected strips of sky.
    r(37,36,90,38,black);
    for(const [y,h,c] of [[37,3,slate],[40,4,zinc],[44,6,slate],[50,10,blue],[60,8,night]])
      r(38,y,87,h,c);
    for(const x of [58,82,108,121]){
      r(x,36,5,33,ink);r(x,36,3,31,brass);r(x,38,2,12,gold);r(x,39,2,3,cream);
    }
    r(42,52,84,3,black);r(42,52,84,1,steel);
    r(56,60,66,2,copper);r(66,62,3,6,brass);
    r(19,68,155,8,ink);r(20,68,153,2,gold);r(21,70,151,3,rust);
    r(25,75,143,9,black);
    // Circular smokebox door and headlamp seen from just off the track.
    for(const [a,b,c] of [[17,19,black],[15,17,steel],[14,16,slate],[12,14,ink],[10,12,blue]])
      oval(37,54,a,b,c);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;r(36+Math.sin(a)*13,53+Math.cos(a)*15,1.5,1.5,silver);
    }
    oval(37,54,6,6,black);oval(37,54,4,4,brass);r(35,52,3,3,cream);
    r(17,26,17,17,ink);r(19,27,13,14,copper);r(16,25,18,3,ink);r(18,25,14,1,gold);
    oval(24,34,7,7,black);oval(24,34,6,6,fire);
    oval(24,34,5,5,amber);oval(23,33,4,4,light);
    // Wheels and eccentric side rods share the same crank angle.
    for(const x of [35,55])wheel(x,87,9);
    for(const x of [82,117,152])wheel(x,81,15,true);
    line(52,79,87,85,ink,5);line(52,79,87,85,steel,3);line(52,79,87,85,silver);
    r(85,85,75,5,black);r(85,85,75,3,zinc);r(85,85,75,1,cream);
    for(const x of [87,122,157]){
      oval(x,86,4,4,night);oval(x,86,3,3,silver);r(x-1,85,2,2,ink);
    }
    r(41,73,23,8,ink);r(42,74,19,5,slate);r(43,74,17,1,steel);
    // Raked pilot with a split front edge.
    p(ink,17,72,34,72,28,95,5,95);
    for(let j=0;j<5;j++)line(18+j*3,74,7+j*5,93,red,2);
    r(4,93,27,3,ink);r(5,93,25,1,scarlet);
    r(14,70,24,5,ink);r(14,70,22,2,red);r(14,70,16,1,copper);
    r(12,75,11,4,black);r(12,75,8,1,steel);
  }

  tank(){this.tower(true);}

  tower(service=false){
    const r=this.rect.bind(this),p=this.p.bind(this),line=this.line.bind(this);
    // Receding trestles, a central riser and a pair of flared timber legs.
    for(const [x,a] of [[48,39],[92,102]]){
      line(x,109,a,183,ink,8);line(x+1,111,a+1,183,umber,4);
      r(a-3,183,15,7,soot);r(a-1,183,10,2,zinc);
    }
    r(67,109,9,80,ink);r(68,111,5,77,slate);r(69,117,1,68,steel);
    for(const y of [125,151,177]){r(65,y,13,4,night);r(65,y,11,1,silver);}
    r(64,186,15,8,umber);
    for(const [x,y,a,b] of [[31,117,102,150],[103,117,28,150],[27,151,107,186],[105,151,21,186]])
      this.beam(x,y,a,b,5,cedar);
    for(const [x,a] of [[31,19],[100,112]]){
      this.beam(x,110,a,187,9,ironwood);line(x+3,112,a+3,186,clay,2);
      r(a-4,186,17,9,soot);r(a-2,186,11,7,zinc);r(a-2,186,12,2,silver);
      for(const y of [118,147,180]){
        const v=x+(a-x)*(y-110)/77;
        r(v-1,y,10,4,night);r(v,y,8,1,zinc);r(v+3,y+1,2,2,sand);
      }
    }
    this.beam(23,149,111,149,6,umber);
    this.beam(29,120,105,120,5);
    // Wood staves under curved iron hoops. Narrower staves at the sides
    // and the broad band of sunlight left of centre round out the tank.
    r(23,34,93,76,ink);
    for(const [x,a,c] of [[25,5,umber],[30,7,ironwood],[37,13,clay],[50,23,copper],
      [73,11,clay],[84,12,ironwood],[96,10,cedar],[106,8,umber]])r(x,34,a,74,c);
    for(const x of [27,31,36,42,49,57,65,73,81,89,96,102,107,111]){
      r(x,37,1,72,cedar);r(x+1,37,1,17+x%6,copper);
      r(x+2,95,1,6+x%4,ironwood);
    }
    for(const y of [38,61,97,105]){
      for(let x=22;x<117;x++){
        const dy=Math.round(3*(1-((x-69)/47)**2));
        r(x,y+dy,1,3,ink);r(x,y+dy,1,1,x<85?steel:zinc);
        if(x%8===0)r(x,y+dy+1,1,1,sand);
      }
    }
    if(service){
      // A faded white water drop on the barrel and a riveted sight glass.
      this.oval(68,83,10,9,cream);this.p(cream,58,81,68,65,78,81);
      this.oval(65,84,4,4,sea);r(97,48,7,49,ink);r(99,51,3,42,silver);r(99,65,3,28,sea);
      for(const y of [52,65,78,91])r(96,y,4,2,cream);
    }else{
      // Painted sign and the marquee star. Only the bulbs and letter faces
      // emit light, keeping the lettering readable through the dusk tint.
      p(ink,28,61,111,61,111,94,105,98,34,98,28,94);
      r(30,63,79,32,brass);r(31,64,77,30,night);r(33,66,73,26,blue);
      for(let x=33;x<108;x+=6){r(x,64,2,1,amber);r(x,93,2,1,amber);}
      this.oval(69,52,16,16,ink);this.oval(69,52,15,15,brass);
      this.oval(69,52,14,14,night);
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4;
        this.p(amber,69,53,69+Math.sin(a-.64)*6,53-Math.cos(a-.64)*6,
          69+Math.sin(a)*14,53-Math.cos(a)*14,69+Math.sin(a+.64)*6,53-Math.cos(a+.64)*6);
        this.p(light,69,53,69+Math.sin(a-.64)*6,53-Math.cos(a-.64)*6,
          69+Math.sin(a)*14,53-Math.cos(a)*14);
      }
      const letters=[
        [14,17,16,23,17,17,14], [14,17,17,17,17,17,14],
        [16,16,16,16,16,16,31], [30,17,17,17,17,17,30],
      ];
      for(const [j,glyph] of letters.entries())for(const [row,bits] of glyph.entries()){
        for(let i=0;i<5;i++)if(bits&(16>>i)){
          const x=35+j*18+i*3,y=68+row*3;
          r(x+1,y+1,3,4,ink);r(x,y,3,3,row<4?light:amber);
        }
      }
    }
    // Patinated conical roof, lit ventilator and finial.
    r(67,2,3,17,ink);r(68,2,1,9,gold);r(61,10,16,10,ink);
    r(63,11,12,8,teal);for(const x of [64,68,72])r(x,12,2,5,amber);
    p(ink,58,11,69,5,80,11);line(59,10,78,10,copper);
    p(black,15,34,61,17,77,17,123,33,123,38,16,38);
    p(service?rust:teal,17,34,62,18,77,18,120,34);
    p(service?clay:sea,29,33,64,18,70,18,62,33);
    p(blue,79,34,72,18,77,18,120,34);
    for(const x of [19,39,65,93,117])line(x,33,65+(x-19)/10,18,x<70?steel:slate);
    r(15,34,108,2,ink);r(17,34,99,1,sand);
    for(let x=21;x<122;x+=9){r(x,36,3,2,fire);r(x,36,2,1,light);}
    // Perimeter walkway and a hinged spout with its counterweight.
    r(15,109,110,7,ink);r(15,109,110,2,copper);r(18,112,104,2,cedar);
    for(const x of [17,35,52,70,88,105,121]){r(x,100,2,10,ink);r(x,100,1,9,steel);}
    r(16,100,108,2,ink);r(17,100,104,1,steel);
    this.ladder(118,39,110);this.ladder(85,115,189);
    if(service){
      this.lantern(119,107);
      return;
    }
    line(24,62,6,124,ink);line(25,62,30,132,ink);
    r(27,128,6,11,night);r(28,128,2,9,zinc);
    line(24,112,4,124,ink,7);line(24,113,5,124,zinc,4);line(24,113,5,124,silver);
    r(3,124,9,8,ink);r(4,125,5,5,zinc);r(2,130,11,3,night);r(2,130,10,1,steel);
    this.lantern(17,107);this.lantern(119,107);
  }

  hoist(){
    const r=this.rect.bind(this),p=this.p.bind(this),line=this.line.bind(this);
    // Sloping backstays and the winding ropes to the engine house.
    for(const x of [69,81])this.beam(x,31,x+68,144,7,cedar);
    line(64,12,188,98,ink,2);line(64,12,188,98,steel);
    line(67,19,179,99,ink);line(77,42,173,105,soot);
    line(75,64,110,73,ink,3);line(77,89,122,98,ink,4);
    // Timber hoist head. An open centre keeps the vertical steel cables
    // visible against the sky, with the lift cage hanging below the pulley.
    for(const [x,a] of [[41,30],[70,82]])this.beam(x,29,a,141,6,umber);
    for(const y of [46,77,108]){
      this.beam(38-(y-46)/7,y,74+(y-46)/7,y+24,3,umber);
      this.beam(75+(y-46)/7,y,37-(y-46)/7,y+24,3,umber);
    }
    r(49,26,2,70,ink);r(66,27,2,69,ink);r(50,27,1,67,steel);
    this.wheel(58,26,16);
    r(54,24,9,5,brass);r(56,24,4,3,sand);
    for(const [x,a] of [[34,16],[78,95]]){
      this.beam(x,16,a,144,8);line(x+3,17,a+3,143,cedar,2);
      r(a-5,142,17,9,ink);r(a-3,142,12,7,zinc);r(a-3,142,12,2,silver);
    }
    for(const [x,y,w] of [[29,40,66],[25,71,73],[21,107,80],[16,137,90]]){
      r(x,y,w,6,ink);r(x,y,w-1,4,cedar);r(x,y,w-1,1,copper);
      for(const a of [x+4,x+w-8])r(a,y+2,2,2,sand);
    }
    p(ink,23,15,43,5,77,3,96,12,96,17,23,18);
    p(slate,25,14,43,6,76,4,94,13);
    p(zinc,26,14,44,6,61,5,48,13);
    line(24,14,95,13,sand);line(43,6,75,4,steel);
    r(40,18,2,20,ink);r(74,17,2,21,ink);
    r(28,33,63,2,ink);r(28,33,63,1,zinc);
    for(let x=29;x<93;x+=12)r(x,34,2,6,ink);
    this.lantern(33,39);this.lantern(87,39);
    this.ladder(20,46,141);
    // Suspended ore bucket and hinged guides.
    line(49,79,58,85,ink,2);line(66,79,58,85,ink,2);
    line(58,85,45,94,ink,2);line(58,85,70,94,ink,2);
    this.ore(44,98,27);
    p(ink,42,95,74,95,70,115,47,115);
    p(slate,45,98,71,98,68,112,49,112);
    r(44,96,28,2,steel);r(49,109,19,2,night);
    for(const x of [51,58,65]){r(x,98,2,14,blue);r(x,99,1,11,steel);}
    // Winch house with a clerestory, brick flue and warm glazed windows.
    r(193,61,9,43,ink);r(195,63,5,39,rust);r(195,63,2,36,clay);
    r(191,59,13,5,ink);r(191,59,12,2,copper);
    r(151,76,42,13,ink);r(154,78,36,9,umber);
    for(let x=156;x<188;x+=7)r(x,79,5,6,amber);
    r(146,74,51,4,night);r(146,74,50,1,steel);
    r(124,92,87,56,ink);r(126,97,82,48,cedar);
    for(let x=126;x<209;x+=6){r(x,99,2,44,umber);r(x+2,99,1,44,ironwood);}
    p(ink,117,96,141,83,195,83,217,96,218,101,117,101);
    p(blue,121,96,142,84,194,84,215,96);
    p(slate,122,96,142,84,171,84,156,96);
    for(let x=124;x<215;x+=9)line(x,96,143+(x-124)*.55,85,zinc);
    r(118,96,99,3,night);r(119,96,97,1,copper);
    for(const x of [152,183]){
      r(x,105,24,20,ink);r(x+2,107,20,16,fire);r(x+2,107,20,12,amber);
      r(x+2,107,20,6,light);r(x+2,113,20,2,umber);
      for(const dx of [8,15])r(x+dx,106,2,17,umber);
      r(x-1,124,26,2,copper);
    }
    r(164,129,24,18,ink);r(166,131,20,15,umber);
    line(166,132,184,144,ironwood,2);line(184,132,166,144,ironwood,2);
    this.lantern(177,123);
    // Ore hopper drains through a gate into the small rail truck.
    for(const x of [86,142])this.beam(x,86,x,144,6);
    this.ore(79,92,75);
    p(ink,76,88,155,88,150,108,124,125,105,125,81,108);
    p(cedar,79,90,152,90,147,107,123,122,107,122,84,107);
    for(const [y,x,w] of [[91,80,71],[97,81,69],[103,83,65],[109,89,52],[115,98,35]]){
      r(x,y,w,4,ironwood);r(x,y,w,1,copper);r(x,y+4,w,1,umber);
    }
    for(const [a,b] of [[80,106],[100,109],[129,121],[149,124]]){
      line(a,89,b,121,ink,3);line(a,89,b,121,zinc);
    }
    r(76,88,79,3,ink);r(77,88,76,1,steel);r(104,120,23,5,ink);r(105,121,20,2,zinc);
    this.rail(62,147,139);
    for(const x of [103,126])this.wheel(x,142,5);
    p(black,92,126,139,126,132,141,98,141);
    p(blue,95,128,136,128,131,138,100,138);
    r(93,126,45,2,steel);r(98,136,34,1,zinc);
    for(const x of [102,114,126]){r(x,128,3,11,ink);r(x,129,1,8,brass);}
  }
}

// Sample the painted side on the vertical plane
// through the near wheels, one strip per pair of projected track knots. This
// gives the pilot, cab and last wagon their own depth, even as the pilot
// passes out of view. A single billboard can't stay on the curving track.
const trainSpan=43;
// Compensate for the exaggerated horizontal bend of the arcade road.
// The wider end of the pilot would otherwise stretch to twice its height.
function trainU(j:number){
  const t=j/trainSpan;
  return t*(1+.275*(1-t));
}
export function drawTrain(fb:FB,density:1|2,segs:Seg[],s:Seg,time:number,tint:number[],fog:number,haze:Col){
  const g=s.landscape!.left.gold!,j=g.z-engineStart;
  if(j<0||j>=trainSpan)return;
  const engine=segs[s.i-j].goldSite;
  if(!engine)return;
  const side=Math.abs(engine.x)-halfGauge;
  const ax=s.X1-side*s.W1,bx=s.X2-side*s.W2;
  const k=engine.scale*SPR_S,sa=k*s.S1,sb=k*s.S2;
  const baseA=s.Y1-railHeight(s.S1),baseB=s.Y2-railHeight(s.S2);
  const u0=trainU(j),du=trainU(j+1)-u0;
  const stack=(44.5/size.engine[0]-u0)/du,neck=(205/size.engine[0]-u0)/du;
  if(stack>=0&&stack<1)steam(fb,ax+(bx-ax)*stack,baseA+(baseB-baseA)*stack,sa+(sb-sa)*stack,time,fog,haze);
  if(neck>=0&&neck<1&&s.cz1+(tankStop-g.z)*SEG_LEN<(DRAW_DIST-1)*SEG_LEN){
    const t=segs[s.i+tankStop-g.z],tank=t.goldSite;
    if(tank){
      const size=tank.scale*SPR_S*t.S1;
      const sc=sa+(sb-sa)*neck;
      waterArm(fb,t.X1+tank.x*t.W1,t.Y1-95*size,size,ax+(bx-ax)*neck,baseA+(baseB-baseA)*neck-51*sc,sc,time);
    }
  }
  if(bx<=0||ax>=fb.w||bx<=ax)return;
  let art=goldRail('engine',density);
  while(art.mip&&art.h>size.engine[1]*sa/.6)art=art.mip;
  const xEnd=Math.min(fb.w,Math.ceil(bx-.5));
  for(let x=Math.max(0,Math.ceil(ax-.5));x<xEnd;x++){
    const u=(x+.5-ax)/(bx-ax),scale=sa+(sb-sa)*u,base=baseA+(baseB-baseA)*u;
    const sx=Math.floor((u0+du*u)*art.w),height=scale*size.engine[1];
    const yEnd=Math.min(fb.h,Math.ceil(base-.5));
    for(let y=Math.max(0,Math.ceil(base-height-.5));y<yEnd;y++){
      const sy=Math.floor((1-(base-y-.5)/height)*art.h);
      const c=art.data[sy*art.w+sx];
      if(!c)continue;
      const col=(c>>>24)===254?c|0xff000000:rgbc(
        Math.min(255,(c&255)*tint[0]),Math.min(255,((c>>8)&255)*tint[1]),Math.min(255,((c>>16)&255)*tint[2]));
      fb.data[y*fb.w+x]=fog>.01?mix(col,haze,fog):col;
    }
  }
}

// Swivel at the tower, suspended elbow and canvas hose at the tender.
function waterArm(fb:FB,x:number,y:number,d:number,a:number,b:number,k:number,time:number){
  const pipe=(x:number,y:number,a:number,b:number,w:number,c:Col)=>{
    const nx=y-b,ny=a-x,n=w/Math.max(1,Math.hypot(nx,ny))/2,dx=nx*n,dy=ny*n;
    fb.poly([x+dx,y+dy,a+dx,b+dy,a-dx,b-dy,x-dx,y-dy],c);
  };
  const top=b-21*k;
  pipe(x-42*d,y-46*d,a,top,1.8*k,ink);
  pipe(x,y,a,top,10*d,black);pipe(x,y,a,top,6*d,zinc);pipe(x,y-2*d,a,top-2*d,2*d,silver);
  fb.rect(x-6*d,y-6*d,12*d,12*d,ink);fb.rect(x-4*d,y-4*d,8*d,8*d,brass);
  fb.rect(a-5*k,top-4*k,10*k,b-top,ink);fb.rect(a-3*k,top-3*k,5*k,b-top,steel);
  fb.rect(a-6*k,b-6*k,12*k,4*k,brass);
  fb.rect(a-3*k,b-2*k,6*k,9*k,sea);
  fb.rect(a-k,b-2*k+time*19%5*k,2*k,4*k,light);
}
