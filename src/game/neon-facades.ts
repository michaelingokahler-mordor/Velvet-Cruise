// A texel is 50 world units. Street and end walls share a shop floor, glass,
// spandrels and cornice. The same floor continues around the street corner.
import { mix, rgb, type Col, type FB } from '../core/fb';
import { ROAD_W, SEG_LEN } from './config';
import { MAX_NEON_FLOORS } from './neon-city';
import type { Theme } from './themes';
import type { Seg } from './track';
import { cellRand } from './terrain';

const UNIT=50, PITCH=18, WIDTH=160, HEIGHT=(MAX_NEON_FLOORS+1)*PITCH;
const enum Paint {
  Wall, Shadow, Pier, Glass, Reflection, Low, High, Blind, Trim, Sign, Light, Door, Frame
}
const textures=new Map<number,Uint8Array>();
const palette=new Uint32Array(13);

/** Repeat bays, never individual illuminated pixels. A closed shop gets
 * a rolled shutter, an open one gets a door, transom and recessed display. */
function pattern(key:number):Uint8Array {
  const prior=textures.get(key);
  if(prior)return prior;
  const buf=new Uint8Array(WIDTH*HEIGHT);
  const bank=key%3===0, modern=key%3===1;
  const tower=key>=12;
  for(let f=0;f<HEIGHT/PITCH;f++){
    const occupied=cellRand(f,key+510)>.34;
    for(let bay=0;bay<8;bay++){
      const glow=cellRand(bay>>1,key*71+f);
      const open=cellRand(bay>>1,key+20)>.48;
      const lit=occupied && glow>.46, light=glow>.82?Paint.High:Paint.Low;
      for(let y=0;y<PITCH;y++)for(let x=0;x<20;x++){
        const u=(bay&1)*20+x;
        let c=Paint.Wall;
        if(!f){
          const jamb=u<3||u>=37,door=u>=6&&u<=13;
          if(y<2)c=Paint.Shadow;
          if(y===2)c=Paint.Pier;
          if(y>=3&&y<=12){
            if(jamb)c=Paint.Shadow;
            else if(!open)c=y%3===1?Paint.Wall:Paint.Glass;
            else if(door)c=u===6||u===13||y===12?Paint.Frame:y<6?Paint.Shadow:Paint.Door;
            else if(u===24||u===35||u===14||y===11)c=Paint.Frame;
            else c=y>11?Paint.Light:u+y>29&&u+y<34?Paint.Blind:Paint.Low;
          }
          if(y===13)c=Paint.Shadow;
          if(y===14||y===15)c=open?Paint.Sign:Paint.Pier;
          if(y===16)c=open?Paint.Trim:Paint.Wall;
          if(y===17)c=Paint.Shadow;
        }else{
          const column=modern?x>0&&x<19:bank?x>4&&x<15:x>2&&x<17;
          if(y===1||y===2)c=Paint.Shadow;
          if(bank&&x<=2)c=x===2?Paint.Shadow:Paint.Pier;
          if(modern&&y===16)c=Paint.Pier;
          if(column&&y>4&&y<15){
            c=lit?light:Paint.Glass;
            if(y===14)c=Paint.Shadow;
            else if(x===10&&!modern)c=Paint.Frame;
            else if(y>=12||(!modern&&y===5))c=lit?Paint.Blind:Paint.Reflection;
            else if(!lit&&modern&&x+y>16&&x+y<22)c=Paint.Reflection;
          }
        }
        // On tall blocks, slim illuminated piers run up the glass and
        // recessed transfer floors break long runs of identical windows.
        if(tower&&f>0){
          if(f%7===0){
            c=y<2||y>14?Paint.Shadow:y<5?Paint.Sign:Paint.Glass;
            if(y===5&&modern)c=Paint.Trim;
          }
          if(bank&&(bay===0||bay===7)&&x<9)
            c=x<2||x>=7?Paint.Shadow:x===2||x===6?Paint.Pier:Paint.Sign;
          if(modern&&bay===3&&x>=2&&x<=16)
            c=x<5||x>13?Paint.Shadow:x===5||x===13?Paint.Pier:x<=9?Paint.Trim:Paint.Sign;
        }
        buf[(f*PITCH+y)*WIDTH+bay*20+x]=c;
      }
    }
  }
  textures.set(key,buf);
  return buf;
}

const ink=rgb(0x110e26);
function material(th:Theme,seed:number,front:boolean,fog:number,haze:Col,res:number) {
  const wall=th.wallBands[seed%th.wallBands.length][(seed>>4)&1];
  const base=mix(wall,ink,front?.39:.18);
  const light=th.windows![(seed>>5)%th.windows!.length];
  const edge=th.neon![(seed>>10)%th.neon!.length];
  const dim=mix(th.windowDark!,wall,.17);
  // Blend narrow panes into the ambient facade before they become subpixel.
  const k=Math.min(1,Math.max(0,(res-1.6)/5.4));
  const avg=mix(base,light,.041);
  const paint=(col:Col)=>mix(mix(avg,col,k),haze,fog);
  palette[Paint.Wall]=paint(base);
  palette[Paint.Shadow]=paint(mix(base,ink,.68));
  palette[Paint.Pier]=paint(mix(base,light,.14));
  palette[Paint.Glass]=paint(dim);
  palette[Paint.Reflection]=paint(mix(dim,edge,.09));
  palette[Paint.Low]=paint(mix(base,light,.46));
  palette[Paint.High]=paint(mix(base,light,.86));
  palette[Paint.Blind]=paint(mix(base,light,.29));
  palette[Paint.Trim]=paint(mix(base,edge,.87));
  palette[Paint.Sign]=paint(mix(base,edge,.43));
  palette[Paint.Light]=paint(light);
  palette[Paint.Door]=paint(mix(base,edge,.26));
  palette[Paint.Frame]=paint(ink);
}

/** Rasterize columns at pixel centres. Each end uses its own perspective
 * scale so that a store entrance cannot slide along its wall on a bend. */
function face(fb:FB,th:Theme,seed:number,fog:number,haze:Col,front:boolean,
              xa:number,xb:number,ya:number,yb:number,sa:number,sb:number,
              start:number,span:number,top:number,bottom=0) {
  const x0=Math.max(0,Math.ceil(Math.min(xa,xb)-.5));
  const x1=Math.min(fb.w,Math.ceil(Math.max(xa,xb)-.5));
  if(x1<=x0)return;
  const tex=pattern(seed%12+(top>12000?12:0)),roof=Math.floor(top/UNIT);
  const res=front?sb*900:Math.min(sb*900,Math.abs(xb-xa)*3);
  material(th,seed,front,fog,haze,res);
  const trim=seed%5===0,flute=front&&seed%3===0;
  const d=fb.data;
  for(let x=x0;x<x1;x++) {
    const t=(x+.5-xa)/(xb-xa),scale=sa+(sb-sa)*t,y=ya+(yb-ya)*t;
    const r0=Math.max(0,Math.ceil(y-top*scale-.5));
    const r1=Math.min(fb.h,Math.ceil(y-bottom*scale-.5));
    if(r1<=r0)continue;
    const u=Math.floor((start+span*t*sb/scale)/UNIT);
    const column=u%WIDTH, inv=1/(UNIT*scale);
    let at=r0*fb.w+x;
    const rib=flute&&u<5;
    for(let r=r0;r<r1;r++,at+=fb.w){
      const h=Math.floor((y-r-.5)*inv);
      let c=tex[h*WIDTH+column];
      if(rib)c=u<2?Paint.Pier:u<4?Paint.Sign:Paint.Shadow;
      if(h>=roof-7)c=h>=roof-2?Paint.Shadow:h>=roof-4?(trim?Paint.Trim:Paint.Pier):Paint.Wall;
      d[at]=palette[c];
    }
  }
}

export function neonWall(fb:FB,s:Seg,n:Seg,th:Theme,right:boolean,fog:number,haze:Col) {
  const seed=right?s.bR:s.bL,next=right?n.bR:n.bL,dir=right?1:-1;
  const h=right?s.wallRH:s.wallH,hn=right?n.wallRH:n.wallH;
  const off=(right?s.wallROff:s.wallOff)*dir;
  const nextOff=dir*(right?n.wallROff:n.wallOff);
  const step=Math.abs(nextOff)<Math.abs(off);
  if(next&&next!==seed&&(hn>h||step)&&!n.tunnel) {
    const x=s.X2+nextOff*s.W2;
    const depth=Math.max(3.5,Math.abs(off)-Math.abs(nextOff));
    face(fb,th,next,fog,haze,true,x,x+dir*depth*s.W2,s.Y2,s.Y2,s.S2,s.S2,0,depth*ROAD_W,hn,step?0:h);
  }
  if(seed&&h>0)face(fb,th,seed,fog,haze,false,s.X1+off*s.W1,s.X2+off*s.W2,
    s.Y1,s.Y2,s.S1,s.S2,s.i*SEG_LEN,SEG_LEN,h);
}
