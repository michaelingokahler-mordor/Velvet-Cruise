import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import type { SpriteBank } from '../core/assets';
import { drawText } from '../core/font';
import { cellRand } from './terrain';
import type { Seg, SprInst } from './track';
import { lowLamp } from './thunder';

const cache=new WeakMap<Spr,Map<string,Spr>>();
const dark=rgb(0x293342),seam=rgb(0x434d5a),steel=rgb(0x82919c),rim=rgb(0xc9d1cf);
const lit=(c:number)=>(rgb(c)&0xffffff|0xfe000000)>>>0;
const amber=lit(0xffb54e),ivory=lit(0xfff0cc),red=lit(0xf55438);

// Keep the painted storm front and city. A low opposite shore gives the
// open stretches a middle distance when the tall towers pan out of view.
const shorelines=new WeakMap<Spr,Spr>();
export function harbourHorizon(base:Spr):Spr {
  const cached=shorelines.get(base);
  if(cached)return cached;
  const {w,h,density=1}=base,target=new FB(w,h),p=new ScaledSurface(target,density);
  target.data.set(base.data);
  const roofs=rgb(0x444c5b),wall=rgb(0x535966),light=rgb(0xdbab72);
  for(const [start,count] of [[15,5],[109,3],[174,4],[283,3],[390,2],[482,5],[576,3]]){
    let x=start;
    for(let i=0;i<count;i++){
      const width=8+Math.floor(cellRand(x,2720)*12);
      const top=p.h-3-Math.floor(cellRand(x,2721)*7);
      p.rect(x,top,width,p.h-top,wall);
      p.rect(x,top,width,1,roofs);
      p.rect(x+width-3,top,3,p.h-top,roofs);
      if(i%3===0)p.rect(x+2,top-2,4,2,wall);
      if(i===2){p.rect(x+4,top-7,1,8,roofs);p.pset(x+4,top-7,light);}
      for(let j=x+2;j<x+width-3;j+=3)
        if(cellRand(j,2722)>.41)p.rect(j,top+2,2,1,light);
      x+=width-1;
    }
  }
  for(let x=0;x<p.w;x++){
    const u=x*Math.PI*2/p.w;
    const bank=2+Math.round(1.4*Math.cos(9*u)+.7*Math.sin(16*u)+1.4*cellRand(x,2723));
    p.rect(x,p.h-bank,1,bank,rgb(0x3e4c54));
    if(x%5===0&&Math.cos(14*u)>.23)p.pset(x,p.h-1,light);
  }
  const spr={w,h,density,data:target.data};
  shorelines.set(base,spr);
  return spr;
}

function make(base:Spr,key:string,w:number,h:number,paint:(fb:ScaledSurface)=>void):Spr {
  let group=cache.get(base);
  if(!group)cache.set(base,group=new Map());
  let spr=group.get(key);
  if(!spr){
    const density=base.density??1,target=new FB(w*density,h*density);
    paint(new ScaledSurface(target,density));
    spr={w:target.w,h:target.h,data:target.data,density};
    spr.mip=halve(spr);
    spr.mip.mip=halve(spr.mip);
    group.set(key,spr);
  }
  return spr;
}

// Four lane centres sit at ±.25 and ±.75 road half-widths. Keep every
// instruction straight ahead, including the amber wet-weather displays.
function gantry(base:Spr,z:number):Spr {
  const panel=z===1150||z===3710||z===5630?'rain':z===2430||z===4990?'steel':'green';
  return make(base,panel,256,112,fb=>{
    fb.target.data.set(base.data);
    fb.rect(28,9,201,48,0);
    fb.rect(27,11,202,4,dark);
    fb.rect(27,46,202,4,seam);
    if(panel==='rain'){
      fb.rect(33,12,190,40,dark);
      fb.rect(36,15,184,34,rgb(0x141d2a));
      for(const x of [51,198]){
        for(let i=0;i<3;i++){
          fb.rect(x+6*i,21,3,7,amber);
          fb.rect(x-2+6*i,27,3,6,amber);
        }
        fb.rect(x-6,36,23,2,amber);
        fb.rect(x-2,40,16,2,amber);
      }
      drawText(fb,'RAIN',128,25,amber,{scale:2,align:'center'});
    }else{
      for(const x of [55,104,152,201]){
        const green=panel==='green';
        fb.rect(x-22,12,44,40,dark);
        fb.rect(x-21,13,42,38,green?rim:steel);
        fb.rect(x-20,14,40,36,green?rgb(0x24654e):rgb(0x203142));
        const c=green?ivory:lit(0x70e2ae);
        fb.rect(x-3,19,6,15,c);
        fb.poly([x-10,32,x+11,32,x,44],c);
        fb.rect(x-6,8,12,3,steel);
        fb.rect(x-5,10,10,1,ivory);
      }
    }
  });
}

function bollard(base:Spr):Spr {
  return make(base,'marker',48,28,fb=>{
    fb.poly([0,28,3,25,13,23,36,23,45,25,48,28],seam);
    fb.rect(4,25,40,1,steel);
    fb.rect(18,21,13,5,dark);fb.rect(19,21,10,3,steel);
    fb.poly([20,22,20,3,27,0,28,22],dark);
    fb.poly([21,21,21,3,26,1,26,21],rim);
    fb.rect(21,3,2,18,steel);fb.rect(20,5,8,8,dark);
    fb.rect(22,6,4,5,amber);fb.rect(22,6,4,1,ivory);
  });
}

export function highwayProp(base:Spr,s:Seg,p:SprInst,bank:SpriteBank):Spr {
  const z=s.highway!.z;
  if(p.name==='gantry')return gantry(base,z);
  if(lowLamp(s,p))return bollard(base);
  if(p.name==='bush_a'&&!p.hit&&s.fork<0){
    const r=cellRand(z,p.x>0?2760:2759);
    const name=z<1050?'bush_c':r<.28?'grass_a':r<.68?'bush_f':'bush_b';
    return bank.get(name)??base;
  }
  return base;
}

// Cable-stayed river crossing. The bases of both portal legs are 2.08 road
// half-widths from the centre. The same coordinates anchor the cable fans.
export const PORTAL_SCALE=3.2;
export const LEG=174;
export function bridgePortal(base:Spr):Spr {
  return make(base,'bridge',400,274,fb=>{
    const shadow=rgb(0x414459),edge=rgb(0xadb4bd),face=rgb(0x8794a2),rust=rgb(0xb84d3e);
    for(const side of [-1,1]){
      const x=200+side*LEG;
      fb.rect(x-11,6,22,265,shadow);
      fb.rect(x-10,7,15,262,face);
      fb.rect(x-9,7,3,260,edge);
      fb.rect(x-14,251,28,23,shadow);fb.rect(x-13,252,20,20,steel);
      fb.rect(x-13,252,21,2,edge);
      for(const y of [8,29,50,71]){
        fb.rect(x-11,y,22,9,rust);fb.rect(x-9,y,3,8,rgb(0xff9670));
      }
      fb.rect(x-13,4,26,4,dark);
      fb.rect(x-4,0,8,4,red);fb.rect(x-2,0,4,2,lit(0xffd0a5));
      for(const y of [105,148,191,234])fb.rect(x-10,y,19,1,seam);
      fb.poly([x+side*3,40,x-side*42,40,x-side*4,84],shadow);
      fb.poly([x-side*3,40,x-side*36,40,x-side*3,74],face);
      fb.rect(x-7,243,13,3,amber);
    }
    fb.rect(30,26,340,19,shadow);
    fb.rect(30,25,340,13,face);
    fb.rect(31,25,338,2,edge);
    fb.rect(32,38,336,3,rust);
    for(let x=56;x<=344;x+=36){
      fb.rect(x,27,2,10,steel);fb.rect(x-4,44,10,3,ivory);
    }
  });
}
