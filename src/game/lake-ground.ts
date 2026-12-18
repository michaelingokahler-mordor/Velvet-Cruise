import { rgb, mix, type Col, type FB } from '../core/fb';
import { LAKE_CAMPS, LAKE_DOCK, type LakeSection } from './crystal-lake';
import type { Seg } from './track';
import { cellRand } from './terrain';

type Band=(k:number,u0:number,u1:number,v0:number,v1:number,c:Col)=>void;
const grass=[0x243b41,0x243848,0x28504e,0x1c3741,0x142d39,0x1c3143].map(rgb);
const moss=[0x355755,0x416260,0x395654,0x274956,0x254557,0x2a4156].map(rgb);
const [cleft,stone,slate,lilac,edge,dirt,fern,glow,pale,silt]=[
  0x182439,0x353c56,0x525a79,0x8c91b4,0x535f64,0x70696b,0x508078,0x8d8276,0x82a8ad,0x233349
].map(rgb);

// Fractured granite on the two bluffs, low grassy banks by the camps.
// All seams share the projected corners of adjacent terrain sections.
export function lakeFace(a:LakeSection,b:LakeSection,k:number,span:number,band:Band) {
  const base=mix(grass[k],moss[k],a.meadow);
  const ledge=k===1||k===2?a.ridge:0;
  band(k,0,1,0,1,mix(base,k===1?stone:slate,ledge));
  if(span<3||k===5)return;
  if(ledge>.02){
    const line=(u:number,v:number,tone:Col)=>band(k,u+a.gravel*.21,v+a.gravel*.21,
      u+b.gravel*.21,v+b.gravel*.21,mix(base,tone,ledge));
    line(.08,.2,cleft);
    line(.31,.46,k===1?slate:stone);
    line(.46,.51,k===1?lilac:cleft);
    line(.69,.75,fern);
  }
  if(k===0) {
    const u=.09+.16*a.gravel,v=.09+.16*b.gravel;
    band(k,0,u,0,v,mix(base,edge,.74));
    band(k,u,u+.035,v,v+.035,mix(base,pale,.28));
  }
  if(span<6||k>3)return;
  const length=k===0?8:21;
  const cell=Math.floor(a.z/length),seed=1781+k*40,r=cellRand(cell,seed);
  if(r<.21)return;
  const n=a.z%length,center=.15+cellRand(cell,seed+1)*.68;
  const swell=(v:number)=>Math.max(0,1-Math.abs(v/length-.5)*2.25)*(.08+.06*r);
  const p=swell(n),q=swell(n+1);
  const c=ledge>.6?(r<.6?stone:cleft):mix(base,r<.65?fern:cleft,.44);
  band(k,center-p,center+p,center-q,center+q,c);
  if(span>14&&r>.41)band(k,center-.96*p,center-.48*p,center-.96*q,center-.48*q,
    ledge>.6?slate:mix(c,fern,.32));
}

// A grass lip, gravel and a narrow wet edge replace the seashore foam.
// The little paths stay outside the painted kerb on both sides.
export function lakeVerge(fb:FB,s:Seg,n:Seg,f:(c:Col)=>Col) {
  const a=s.landscape!.left.lake!,b=n.landscape?.left.lake??a;
  const strip=(x:number,y:number,u:number,v:number,c:Col)=>
    fb.trap(s.Y2,s.X2+s.W2*u,s.X2+s.W2*v,s.Y1,s.X1+s.W1*x,s.X1+s.W1*y,f(c));
  const edgeA=1.14+s.beach,edgeB=1.14+n.beach;
  const grassA=1.33+a.bank*.24,grassB=1.33+b.bank*.24;
  const x=edgeA-.12-.24*a.gravel,y=edgeB-.12-.24*b.gravel;
  strip(1.12,edgeA,1.12,edgeB,edge);
  strip(1.13,1.22,1.13,1.22,slate);
  strip(grassA,edgeA,grassB,edgeB,mix(moss[0],fern,a.cove*.54));
  strip(x,edgeA,y,edgeB,mix(stone,dirt,a.bank));
  strip(x,x+.05,y,y+.05,glow);
  strip(edgeA-.095,edgeA,edgeB-.095,edgeB,silt);
  strip(edgeA-.027,edgeA,edgeB-.027,edgeB,pale);
  strip(-1.42,-1.12,-1.42,-1.12,edge);
  strip(-1.22,-1.13,-1.22,-1.13,slate);
  if(s.W1<7)return;
  const z=a.z,idx=Math.floor(z/6),r=cellRand(idx,1789);
  if(r<.66) {
    const u=1.53+r*.54,v=Math.max(0,1-Math.abs(z%6-3)*.4)*.06;
    const w=Math.max(0,1-Math.abs(z%6-2)*.4)*.06;
    strip(u-v,u+v,u-w,u+w,r<.45?moss[3]:fern);
  }
}

// Work in road widths on the level camp clearings.
export function lakePaths(fb:FB,s:Seg,l:LakeSection,f:(c:Col)=>Col) {
  const strip=(x:number,y:number,u:number,v:number,c:Col)=>
    fb.trap(s.Y2,s.X2+s.W2*u,s.X2+s.W2*v,s.Y1,s.X1+s.W1*x,s.X1+s.W1*y,f(c));
  const distance=l.z-LAKE_DOCK;
  if(distance>=-43&&distance<0){
    const a=1.15+2.13*((43+distance)/43)**2,b=1.15+2.13*((44+distance)/43)**2;
    strip(Math.max(1.13,a-.27),a+.27,Math.max(1.13,b-.27),b+.27,stone);
    strip(Math.max(1.13,a-.21),a+.21,Math.max(1.13,b-.21),b+.21,glow);
  }
  const i=l.z-(l.z<3600?LAKE_CAMPS[0]:LAKE_CAMPS[1]);
  if(i< -64||i>=1)return;
  const path=(j:number)=>1.15+3.45*((j+64)/65)**1.62;
  const a=path(i),b=path(i+1);
  strip(-a-.38,Math.min(-1.13,-a+.38),-b-.38,Math.min(-1.13,-b+.38),stone);
  strip(-a-.28,Math.min(-1.13,-a+.28),-b-.28,Math.min(-1.13,-b+.28),dirt);
  strip(-a-.22,-a-.13,-b-.22,-b-.13,glow);
}
