import { FB, mix, type Col, type Spr } from '../core/fb';
import { HORIZON } from './config';
import type { Seg } from './track';
import type { Theme } from './themes';
import { cellRand } from './terrain';

// The far panorama includes a baked glint. Its mountains pan faster than
// the sky, so that highlight would detach from the moon on every bend.
// Start at the tree line and use one reflection over the entire lake.
export class LakeWater {
  private water:Uint32Array;
  private top:number;
  constructor(private d:1|2) {
    this.top=(HORIZON-13)*d;
    this.water=new Uint32Array(320*180*d*d);
  }

  paint(fb:FB,moonX:number,time:number,theme:Theme){
    const {w,h,data}=fb,d=this.d,top=this.top,px=this.water;
    const {seaA,seaB,glitter,glitter2}=theme;
    for(let y=top;y<h;y++){
      const depth=(y-top)/d,row=Math.floor(depth),o=y*w;
      const n=cellRand(row,547),t=time*.96+row*.91;
      // Use the two original navy tones. Confine the soft reflection of
      // the far bank to the foot of the mountains, above the open water.
      const base=row%2?seaB:seaA;
      if(depth<11){
        const delta=Math.round((Math.sin(t)*.74+1.6*n-.8)*(1+depth*.27)*d);
        const src=(top-1-Math.floor(depth*2.08*d))*w;
        const tint=.56+.44*(depth/11)**2;
        for(let x=0;x<w;x++){
          const i=Math.max(0,Math.min(w-1,x+delta));
          px[o+x]=mix(data[src+i],base,tint);
        }
      }else px.fill(base,o,o+w);
      const stroke=(x:number,r:number,col:Col,a:number)=>{
        const start=Math.max(0,Math.floor(x-r*d)),end=Math.min(w,Math.ceil(x+r*d));
        for(let i=start;i<end;i++)px[o+i]=mix(px[o+i],col,a);
      };
      if(n>.72)for(let x=35*n;x<320;x+=41+n*35)
        stroke((x+1.6*Math.sin(t))*d,.8+n*1.35,glitter2,.11);
      // Broken glints rather than a continuous light wash. In Plus the
      // thin strokes occupy one physical pixel, like the original lake.
      if(depth>=72||y%d!==0)continue;
      const half=depth<11?2+depth*.63:9+(depth-11)*1.88;
      const fade=Math.min(1,(72-depth)/36),count=depth<11?3:depth<17?5:9;
      for(let k=0;k<count;k++){
        const f=cellRand(row,61+k),phase=(Math.floor(time*6)+Math.floor(f*11))%11;
        if(phase<2||cellRand(row,81+k)>(depth<11?.73:.61))continue;
        const u=(k+.18+.64*f)/count*2-1;
        const x=moonX+(u*half+Math.sin(t)*.6)*d;
        const warm=Math.abs(u)<.65&&phase>=3&&phase<=7;
        stroke(x,.58+f*(.75+Math.min(32,depth)*.044),warm?glitter:glitter2,fade);
      }
    }
    data.set(px.subarray(top*w),top*w);
  }

  // Insert the mirror at the same depth as its source. Nearer rows read
  // this plane only over water, so no reflection can run across a bend.
  reflect(s:Spr,x:number,y:number,scale:number,flip:boolean,strength:number,time:number){
    const w=320*this.d,h=180*this.d,span=s.w*scale,depth=Math.min(24*this.d,s.h*scale*.72);
    if(strength<.02||span<3||depth<1)return;
    for(let i=0;i<depth;i++){
      const row=Math.ceil(y-.5)+i;
      if(row<this.top||row>=h)continue;
      const phase=i/this.d;
      const left=x-span*.5+this.d*Math.sin(phase*2+time*1.6)*(.35+phase*.14);
      const a=Math.max(0,Math.ceil(left-.5)),b=Math.min(w,Math.ceil(left+span-.5));
      const r=s.h-1-Math.floor(i/(scale*.72));
      const alpha=strength*(1-i/depth)*(.85+.15*Math.sin(phase*4.2-time));
      for(let j=a;j<b;j++){
        const u=Math.floor((j+.5-left)/scale);
        const pixel=s.data[r*s.w+(flip?s.w-1-u:u)];
        if(pixel>>>24){
          const o=row*w+j;
          this.water[o]=mix(this.water[o],pixel,alpha);
        }
      }
    }
  }

  // The same scanlines also fill the narrow inlet between the two roads.
  // Clip each bank separately so the unchosen road retains its own surface.
  strip(fb:FB,s:Seg,leftT:number,leftB:number,rightT=fb.w,rightB=fb.w) {
    const {w,h,data}=fb;
    const a=Math.max(0,Math.ceil(s.Y2-.5)),b=Math.min(h,Math.ceil(s.Y1-.5));
    for(let y=a;y<b;y++){
      const t=(y+.5-s.Y2)/(s.Y1-s.Y2);
      const l=Math.max(0,Math.ceil(leftT+(leftB-leftT)*t-.5));
      const r=Math.min(w,Math.ceil(rightT+(rightB-rightT)*t-.5));
      if(r<=l)continue;
      const o=y*w,p=Math.max(y,this.top)*w;
      data.set(this.water.subarray(p+l,p+r),o+l);
    }
  }
}
