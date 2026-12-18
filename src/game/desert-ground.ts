import { mix, rgb, type Col, type FB } from '../core/fb';
import type { LandSection } from './landscape';
import { DESERT_STATION } from './desert';
import { cellRand } from './terrain';
import type { Seg } from './track';

type Band=(k:number,u0:number,u1:number,v0:number,v1:number,c:Col)=>void;
const sand=[0xde9c5e,0xe8a95b,0xc57844,0xd99050,0xbc6c48,0xb46a4e].map(rgb);
const high=[0xe9bb88,0xe0ae83,0xc68a73,0xdeac8c,0xc58971,0xb77b68].map(rgb);
const wash=[0xcb814f,0xedab6c,0x964649,0xb96749,0xad5945,0xa05148].map(rgb);
const [silt,glare,shadow,clay,copper,gravel]=[0xffcd86,0xffdb94,0x783c46,0xa55340,0xe98d4c,0xc99775].map(rgb);

// The stream has cut through the orange cap rock down to a pale gravel
// floor. All courses track the same winding banks, even over a steep crest.
export function desertFace(a:LandSection,b:LandSection,k:number,span:number,band:Band,right:boolean) {
  const d=a.desert!,n=b.desert!;
  let base=mix(mix(sand[k],high[k],d.pale),wash[k],d.wash);
  base=mix(base,gravel,d.apron);
  band(k,0,1,0,1,base);
  if(k===5||span<3||d.apron>.95)return;
  if(d.wash && (k===2||k===3)){
    const course=(u:number,v:number,tone:Col)=>{
      const h=k===2?d.bed:1-d.bed,j=k===2?n.bed:1-n.bed;
      const p=(x:number,t:number)=>k===2?1-x*t:x*t;
      band(k,p(u,h),p(v,h),p(u,j),p(v,j),mix(base,tone,d.wash));
    };
    course(0,.84,silt);
    course(.84,1,shadow);
    course(1,1.14,copper);
    course(.42,.54,mix(silt,clay,.32));
    if(k===3)band(k,.76,.83,.76,.83,mix(base,copper,d.wash));
  } else if(k===0&&d.wash>.01){
    // The shallow side channel comes close to the hard shoulder. Gravel
    // bars taper out at both ends. Leave room for the curve signs.
    const bank=(r:typeof d)=>.08+.39*r.bed+.16*r.ripple;
    const u=bank(d),v=bank(n);
    const seam=(l:number,r:number,c:Col)=>band(0,u+l,u+r,v+l,v+r,mix(base,c,d.wash));
    seam(-.07,0,clay);
    seam(0,.35,silt);
    seam(.35,.38,shadow);
    const run=(r:typeof d)=>.22+.1*Math.sin(r.z*.086+(right?4:0));
    const x=u+run(d),y=v+run(n);
    band(0,x-.09,x,y-.09,y,mix(base,gravel,d.wash));
    const i=Math.floor(d.z/19);
    const size=(j:number)=>Math.max(0,1-Math.abs(j-i*19-9)*.13)*.093;
    const p=size(d.z),q=size(n.z);
    band(0,u+.13-p,u+.13+p,v+.13-q,v+.13+q,mix(base,glare,d.wash));
  } else if(k===0) {
    // Broken seams of coarse sand at the edge of the hard shoulder.
    const u=.13+.22*d.ripple,v=.13+.22*n.ripple;
    band(k,0,u,0,v,mix(base,clay,.25*(1-d.apron)));
    band(k,u,u+.07,v,v+.07,mix(base,glare,.55*(1-d.apron)));
  }
  if(span<6)return;
  // Elongated flurries of gravel and the short slip faces of wind drifts.
  const length=k===0?6:17+k*2;
  const z=d.z+k*13+(right?3:0),cell=Math.floor(z/length),key=(right?880:812)+k*20;
  const seed=cellRand(cell,key);
  if(seed<.26)return;
  const m=.12+cellRand(cell,key+1)*.7;
  const h=(p:number)=>Math.max(0,1-Math.abs(p/length-.5)*2.6);
  const t=z%length,u=h(t),v=h(t+1);
  if(!u&&!v)return;
  const size=k===0?.025+.08*seed:.13;
  const top=m+(d.ripple-.5)*.13,far=m+(n.ripple-.5)*.13;
  const c=mix(base,seed>.61?glare:clay,(1-d.apron)*(k===0?.44:.24));
  band(k,top-u*size,top+u*size,far-v*size,far+v*size,c);
  if(span>20&&k===0&&seed>.55)
    band(k,top+.11-u*.016,top+.11+u*.026,far+.11-v*.016,far+.11+v*.026,mix(base,shadow,.46));
}

// Two sets of wheel ruts turn from the verge onto the flat pump apron.
export function stationDrive(fb:FB,s:Seg,z:number,f:(c:Col)=>Col) {
  const u=z-DESERT_STATION;
  if(u< -71||u>=13)return;
  const strip=(a:number,b:number,c:number,d:number,tone:Col)=>
    fb.trap(s.Y2,s.X2+s.W2*c,s.X2+s.W2*d,s.Y1,s.X1+s.W1*a,s.X1+s.W1*b,f(tone));
  const lane=(i:number)=>1.11+5.9*Math.pow((i+71)/68,1.82);
  const l=lane(u),r=lane(u+1);
  const inner=(x:number)=>Math.max(1.11,x);
  strip(inner(l-.53),l+.53,inner(r-.53),r+.53,clay);
  strip(inner(l-.46),l+.46,inner(r-.46),r+.46,silt);
  for(const off of [-.19,.19])strip(inner(l+off-.06),inner(l+off+.06),inner(r+off-.06),inner(r+off+.06),gravel);
}
