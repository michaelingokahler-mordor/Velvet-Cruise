import { mix, rgb, type Col, type FB, type Spr } from '../core/fb';
import type { Seg } from './track';
import { HORIZON } from './config';

/** At the fork the hills recede behind the city first. Keep the sky and
 * moon on the longer dusk fade without showing cliffs through lit windows. */
export function revealSkyline(dst:FB,city:FB,far:Spr,heading:number,t:number) {
  const scale=dst.w/320,d=far.density??1;
  const top=(HORIZON-far.h/d)*scale;
  const left=((Math.floor(heading)*d)%far.w+far.w)%far.w;
  const a=Math.min(1,t/.56),k=a*a*(3-2*a);
  for(let y=top;y<(HORIZON+14)*scale;y++){
    const row=Math.floor((y-top)*d/scale)*far.w;
    for(let x=0;x<dst.w;x++){
      if(row<far.data.length && !(far.data[row+(left+Math.floor(x*d/scale))%far.w]>>>24))continue;
      const i=y*dst.w+x;
      dst.data[i]=mix(dst.data[i],city.data[i],k);
    }
  }
}

const [ink,paving,kerb,joint,cap,stone,night,lagoon,brass,red,petal,blue]=[
  0x19162d,0x423958,0x756780,0x2a233e,0x827599,0x473c65,
  0x100e28,0x241d50,0xffbc53,0x72233e,0xfc549e,0x44cbee
].map(rgb);

/** Reflect the actual skyline columns, including the horizontal wrap when
 * turning. Colour breaks up at the waterline in short horizontal ripples. */
function water(fb:FB,s:Seg,side:number,far:Spr,heading:number) {
  const scale=fb.w/320,d=far.density??1,w=far.w,mid=HORIZON*scale;
  const start=Math.max(0,Math.ceil(s.Y2-.5)),end=Math.min(fb.h,Math.ceil(s.Y1-.5));
  const l=s.X1+side*s.W1*3.34,r=s.X2+side*s.W2*3.34;
  if(side>0?Math.min(l,r)>fb.w:Math.max(l,r)<0)return;
  for(let y=start;y<end;y++){
    const t=(y+.5-s.Y2)/(s.Y1-s.Y2);
    const edge=Math.round(r+(l-r)*t),lo=side>0?Math.max(0,edge):0,hi=side>0?fb.w:Math.min(edge,fb.w);
    const h=(y-mid)/scale,wave=Math.sin(6.78*h)+.6*Math.cos(2.24*h);
    const v=Math.floor(Math.abs(.8*h+wave)*d)%(far.h-1);
    const row=(far.h-1-v)*w;
    const dx=Math.floor(heading)+wave*1.1;
    const base=mix(lagoon,night,Math.min(1,Math.max(0,h/30)));
    for(let x=lo;x<hi;x++){
      const u=Math.floor((x/scale+dx)*d);
      const c=far.data[row+((u%w+w)%w)];
      const k=.56+.17*wave;
      fb.data[y*fb.w+x]=(c>>>24)?mix(base,c,k):base;
    }
  }
}

export function neonPavement(fb:FB,s:Seg,front:boolean,far:Spr|undefined,heading:number,fog:number,haze:Col){
  const a=s.neon!,{X1,X2,W1,W2,Y1,Y2}=s;
  const tint=(c:Col)=>fog>.004?mix(c,haze,fog):c;
  if(front){
    // Paving joints recede to one tone. The shoulder itself stays driveable.
    for(const dir of [-1,1] as const){
      const band=(l:number,r:number,c:Col)=>{
        const u=dir<0?-r:l,v=dir<0?-l:r;
        fb.trap(Y2,X2+u*W2,X2+v*W2,Y1,X1+u*W1,X1+v*W1,tint(c));
      };
      const court=a.court?.dir===dir?a.court:undefined;
      const apron=court && court.distance>=-40 && court.distance<2;
      if(W1>10){
        band(1.33,3.4,s.i%9===0?mix(paving,joint,.37):paving);
        band(1.27,1.31,ink);
        band(1.31,1.36,apron?joint:kerb);
        band(1.77,1.79,joint);
        band(2.31,2.34,joint);
        if(court&&apron){
          const {x,width,distance,kind}=court;
          const entrance=kind==='hotel'||kind==='cinema';
          const edge=entrance?brass:kind==='gas'?blue:petal;
          band(1.32,x+width*.55,joint);
          band(1.36,x+width*.53,distance%6===0?stone:paving);
          if(distance> -19)band(1.36,x+width*.53,mix(paving,edge,.24*(19+distance)/19));
          if(entrance){
            band(x-.47,x+.47,red);
            for(const q of [-.47,.43])band(x+q,x+q+.04,brass);
          }else if(distance> -16&&distance%6===0)band(x-width*.46,x+width*.46,cap);
          if(distance===-39||distance===-2)band(1.36,x+width*.53,mix(paving,edge,.57));
        }
      }
      if(a.spill?.dir===dir) {
        const c=rgb(a.spill.colour),g=a.spill.gain;
        band(1.38,2.41,mix(paving,c,.14*g));
        band(1.6,2.13,mix(paving,c,.22*g));
        band(1.32,1.36,mix(kerb,c,.7*g));
      }
    }
    if(a.water&&far)water(fb,s,a.water,far,heading);
  }
  if(!a.water)return;
  // A low sea wall along the physical edge of the wide run-off. Preserve
  // its silhouette even if the ground projects onto less than a scanline.
  const side=a.water;
  const x1=X1+side*3.34*W1,x2=X2+side*3.34*W2;
  if(side>0?Math.min(x1,x2)>fb.w:Math.max(x1,x2)<0)return;
  const rail=(lo:number,hi:number,c:Col)=>{
    fb.poly([x1,Y1-lo*s.S1,x2,Y2-lo*s.S2,x2,Y2-hi*s.S2,x1,Y1-hi*s.S1],tint(c));
  };
  rail(0,275,s.i%12===0?night:ink);
  rail(275,334,stone);
  rail(334,377,cap);
  if(s.i%24===0){
    rail(0,468,stone);
    rail(312,421,brass);
  }
}
