// Material ribbons follow the same projected corners as the terrain. There
// is no screen-space texture crawl and no per-frame random number stream.
import { mix, rgb, type Col } from '../core/fb';
import { cellRand } from './terrain';
import type { LandSection } from './landscape';

type Band=(k:number,a:number,b:number,c:number,d:number,color:Col)=>void;
const [dust,red,ochre,silt,far,foot]=[0xb57c69,0xb97761,0xd39872,0xaf746e,0x936279,0xb57976].map(rgb);
const [ash,mauve,plum,clay,copper,light]=[0x493044,0x7d4757,0x613747,0x99525a,0xd77a57,0xffac69].map(rgb);
const [salt,rose,glare,lilac,haze]=[0xf5dfcc,0xe9c5b9,0xffedd2,0xd4b6bd,0xe6c6bf].map(rgb);
const earth=[dust,ochre,red,silt,far,foot],brine=[rose,salt,glare,lilac,haze,rose];

export function valleyFace(a:LandSection,b:LandSection,k:number,span:number,band:Band) {
  const v=a.valley!,u=b.valley!;
  const rock=Math.max(a.cutting,b.cutting),flat=v.salt;
  const base=mix(earth[k],brine[k],flat);
  const c=k<3&&v.apron?mix(base,k===1?rgb(0x9b7369):dust,v.apron*.84):base;
  if(k===1&&rock>.025&&v.apron<.99) {
    // Stratified sandstone. Oblique faults interrupt the broad strata and
    // lit edges narrow as the cut recedes into the valley floor.
    const strength=Math.min(1,rock*2.7)*(1-v.apron);
    const line=(lo:number,hi:number,tone:Col)=>band(1,
      v.ledge+lo,v.ledge+hi,u.ledge+lo,u.ledge+hi,mix(c,tone,strength));
    band(k,0,1,0,1,mix(c,mauve,strength));
    if(span<4)return;
    const lip=(t:typeof v)=>.88+.09*t.chip;
    band(k,0,v.ledge-.09,0,u.ledge-.09,mix(c,plum,strength));
    line(-.11,-.055,ash);
    line(-.055,-.02,clay);
    line(.12,.22,copper);
    band(k,lip(v),1,lip(u),1,mix(c,copper,strength));
    if(span<12)return;
    const block=Math.floor(v.z/16),lit=cellRand(block,2071);
    if(lit>.28)line(.19,.213,light);
    const fracture=(t:typeof v)=>Math.max(0,1-Math.abs(t.z-block*16-7)/6);
    const p=fracture(v),q=fracture(u);
    if(p+q>0)band(k,v.ledge+.2-p*.12,v.ledge+.2+p*.28,u.ledge+.2-q*.12,u.ledge+.2+q*.28,
      mix(c,lit>.6?clay:plum,strength));
    return;
  }
  band(k,0,1,0,1,k===2&&rock>.05?mix(c,copper,Math.min(.6,rock)):c);
  if(k===5||span<3||v.apron>.02)return;
  // Salt islands with a darker edge and a small reflected strip of sky.
  // Irregular cells, deliberately separated by an unbroken white surface.
  const length=k===0?7:k===1?11:19;
  const z=v.z+31*k,cell=Math.floor(z/length),key=2630+k*71;
  const seed=cellRand(cell,key),t=z%length;
  const taper=(x:number)=>Math.max(0,Math.min(1,x/3,(length-1-x)/3));
  const h=.09+.19*seed,mid=.34+.32*cellRand(cell,key+1),a0=h*taper(t),a1=h*taper(t+1);
  if(flat>.12&&k>0){
    if(seed<.19||a0+a1===0)return;
    band(k,mid-a0,mid+a0,mid-a1,mid+a1,mix(c,lilac,.48*flat));
    if(span>11)band(k,mid-a0*.82,mid+a0,mid-a1*.82,mid+a1,mix(c,seed>.72?rose:glare,.74*flat));
    if(k===1&&span>14)band(k,mid+a0*.65,mid+a0,mid+a1*.65,mid+a1,mix(c,glare,flat));
  } else if(span>5&&seed>.32&&a0+a1>0) {
    band(k,mid-a0,mid+a0,mid-a1,mid+a1,mix(c,seed>.67?light:plum,k===0?.19:.14));
  }
}
