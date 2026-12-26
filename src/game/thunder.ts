// Thunder Highway scenery. All offsets are local to the highway.
import type { Seg, SprInst } from './track';
import type { IndustrialSite } from './thunder-industry';
import type { CityBlock } from './thunder-skyline';
import type { StopSite } from './thunder-stop';
import { ROAD_W, SPR_S } from './config';
import { cellRand, vnoise } from './terrain';

export type HighwaySite = IndustrialSite | CityBlock | StopSite;
export function highwayPlant(z:number,right:boolean):string {
  const r=cellRand(z,right?2760:2759);
  return z<1050?'bush_c':r<.28?'grass_a':r<.68?'bush_f':'bush_b';
}
interface Site { kind:HighwaySite; x:number; scale:number; flip:boolean }
export interface HighwaySection {
  z:number;
  left:number;
  right:number;
  bridge:number;
  site?:Site;
  apron?:number;
  tower?:number;
  feeder?:number;
  radar?:'limit'|'camera';
}

export const SPEED_LIMIT=120;
export const SPEED_CAMERA=4018;
// The sensor faces approaching traffic. The lens is still in view at the trigger.
export const RADAR_TRIGGER=SPEED_CAMERA-34;
const LIMIT_SIGN=3812;
const ROAD_NUMBERS=[487,1445,2295,2970,5077,6382];
export const BRIDGE_SPAN=164;
export const TOWER_ONE=5880;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>{const u=clamp(x);return u*u*(3-2*u);};
const stretch=(z:number,from:number,to:number,ramp=55)=>ease((z-from)/ramp)*ease((to-z)/ramp);

// High screens only protect built-up blocks. The cut-outs have continuous
// concrete footings, the same setback as the original wall, and a clear view
// over them. Leave a low opening before the advance direction board.
function screen(z:number,right:boolean):number {
  const high=right
    ? Math.max(stretch(z,355,810),stretch(z,1040,1450),stretch(z,2020,2360),
      stretch(z,2660,2970),stretch(z,4100,4280),stretch(z,4840,5450),stretch(z,6200,6610))
    : Math.max(stretch(z,85,275),stretch(z,855,1195),stretch(z,1790,2020),
      stretch(z,2100,2350),stretch(z,2710,3120),stretch(z,3660,4100),stretch(z,4540,4990),stretch(z,5360,5735),stretch(z,6180,6510));
  return ease(z/75)*(305+high*(1210+480*vnoise(z/185,right?2700:2701)));
}

export function* dressHighway(segs:Seg[],first:number,end:number):Generator<void>{
  for(let i=first;i<end;i++){
    const z=i-first,s=segs[i];
    if(z%192===0)yield;
    const bridge=stretch(z,5740,6190,60);
    const section:HighwaySection={z,bridge,left:screen(z,false),right:screen(z,true)};
    s.highway=section;
    // Signed distance to the nearest stay tower, including the two back spans.
    const delta=z-(z<TOWER_ONE+BRIDGE_SPAN/2?TOWER_ONE:TOWER_ONE+BRIDGE_SPAN);
    if(Math.abs(delta)<=76)section.tower=delta;
    // Transmission lines run behind the crash barrier on the approach to
    // the switchyard. The outer pylons are scenery, not new obstacles.
    if(z>=1215&&z<=1599)section.feeder=z-1215;
    // Let the generator consume its usual random sequence, then remove the
    // transverse props *and their hits*. The longitudinal rail follows the
    // actual wall boundary. Never modify Track's shared empty sprite array.
    if(s.sprites.length)s.sprites=s.sprites.filter(p=>{
      if(p.name==='pylon'||p.name==='barrier'||p.name==='hwy_sign')return false;
      if(s.fork>=0)return true;
      if(p.name==='hwy_lamp_lit'){
        // Keep the sign and its collision footprint clear of the next post.
        if(ROAD_NUMBERS.some((at,i)=>Math.abs(z-at)<=16&&(p.x>0)===(i%2===0)))return false;
        if(p.x>0&&(z>3290&&z<3600||z>LIMIT_SIGN-95&&z<LIMIT_SIGN+10||
          z>SPEED_CAMERA-95&&z<SPEED_CAMERA+10))return false;
        if(p.x<0&&(z>3280&&z<3650||z>6460&&z<6620))return false;
        if(lowLamp(s,p))return !bridge&&Math.floor(z/14)%5===(p.x>0?1:3);
      }
      if(p.name!=='bush_a'||p.hit)return true;
      if(z>=3280&&z<=3650)return false;
      const seed=p.x>0?2710:2712;
      return !bridge&&vnoise(z/54,seed)>.38&&cellRand(z,seed+1)>.38&&
        !s.sprites.some(other=>other.hit&&Math.sign(other.x)===Math.sign(p.x));
    });
  }

  // Half-widths at the foot of the posts in logical atlas pixels.
  const sign=(z:number,x:number,scale:number,half:number,radar?:HighwaySection['radar'])=>{
    const s=segs[first+z];
    if(!s?.highway)return;
    if(radar)s.highway.radar=radar;
    const hit=half*scale*SPR_S/ROAD_W;
    s.sprites=[...s.sprites,{name:'hwy_sign',x,y:0,scale,flip:false,hit}];
  };
  for(const [index,z] of ROAD_NUMBERS.entries())sign(z,index%2?-1.92:1.92,2.2,18);
  sign(LIMIT_SIGN,1.86,3.3,11,'limit');
  sign(SPEED_CAMERA,1.66,3.2,18,'camera');

  // Every site is on the far side of the wall. A signed offset chooses
  // the bank. Look through low sections rather than raising the buildings.
  const site=(z:number,kind:HighwaySite,x:number,scale:number,flip=false)=>{
    const g=segs[first+z]?.highway;
    if(!g)return;
    g.site={kind,x,scale,flip};
    // A hardstand surrounds the loading bays and plant. It shares the
    // highway grade and runs behind the screen, clear of the shoulder.
    for(let i=first+z-45;i<=first+z+47;i++){
      const pad=segs[i]?.highway;
      if(pad)pad.apron=Math.sign(x);
    }
  };
  site(235,'wharf',4.65,4.2);
  site(574,'tenements',-5.8,4.6);
  site(1697,'switchyard',-4.45,4.15);
  site(1935,'turbineHall',4.8,4.7);
  site(2165,'offices',-6.2,5.6);
  site(2380,'tenements',4.85,4.2,true);
  site(2495,'offices',-6.4,6.1);
  site(2555,'tenements',-4.4,3.8);
  site(2649,'crown',-5.85,5.7);
  site(2815,'offices',5.9,5.4,true);
  site(2920,'tenements',4.7,4.55);
  site(3267,'offices',-5.7,4.7,true);
  // On the outside of the bend, each part of the service area stays in
  // view while the driver approaches. Only the trucks can be mirrored.
  site(3401,'fuelSign',-3.18,3.9);
  site(3481,'fuel',-4.32,4.25);
  site(3561,'truckStop',-4.12,3.75,true);
  site(4230,'offices',-6.3,5.4);
  site(4405,'tenements',5.2,4.6,true);
  site(4660,'depot',5.1,4.25);
  site(4746,'towTruck',3.65,3.85);
  site(5095,'tenements',-5.6,4.95);
  site(5730,'offices',6.3,5.2,true);
  // Normal random placement can never fit these wide signs into the verge.
  // Place them on their own pads behind it and outside the collision wall.
  for(const [z,name] of [[770,'billboard_a'],[5290,'billboard_b']] as const){
    const s=segs[first+z];
    if(s?.highway)s.sprites=[{name,x:-3.55,y:0,scale:3.85,hit:0,flip:false},...s.sprites];
  }
}

export function lowLamp(s:Seg,p:SprInst):boolean {
  const g=s.highway;
  if(!g||p.name!=='hwy_lamp_lit')return false;
  const z=g.z,right=p.x>0;
  if(s.forkLand)return s.forkLand.blend>.26;
  if(g.bridge>.04||z>6630)return true;
  if(!right&&(z>655&&z<778||z>1550&&z<1700||z>2520&&z<2655||z>5200&&z<5300))return true;
  if(right&&(z>135&&z<246||z>1820&&z<1940||z>4520&&z<4760))return true;
  // Paired lights downtown, staggered poles in the industrial district,
  // short reflective delineators beside the river.
  if(z>2350&&z<3410)return false;
  if(z<1200)return Math.floor(z/14)%3===(right?1:0);
  return Math.floor(z/14)%2===(right?1:0);
}
