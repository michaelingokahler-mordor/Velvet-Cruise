// Neon City uses the existing block seeds, bends and tunnel spans. All
// addresses here are measured from the join, never from the start of a run.
import { ROAD_W, SPR_S } from './config';
import { neonHit } from './neon-contact';
import type { NeonVenue } from './neon-venues';
import { PROP_INFO } from './themes';
import type { Seg, SprInst } from './track';

type District = 'strip' | 'arcade' | 'boulevard' | 'towers' | 'canyon';
type Side = -1 | 1;
export interface NeonSite {
  kind: NeonVenue | 'wheel';
  scale: number;
  x: number;
  br?: Side;
  y?: number;
}
export interface NeonSection {
  z: number;
  district: District;
  court?: { dir: Side; distance: number; width: number; x: number; kind: NeonVenue };
  water?: Side;
  spill?: { dir: Side; gain: number; colour: number };
}

const sites: [number, NeonVenue, Side, number, number][] = [
  // address, frontage, side, width of art in pixels, scale
  [246, 'gas', 1, 184, 4.65],
  [921, 'diner', -1, 184, 4.9],
  [2834, 'cinema', 1, 208, 6.35],
  [-93, 'hotel', -1, 208, 7.5],
];

const kerb: [number, Side, string][] = [
  [152,-1,'hydrant'],[312,1,'bus_stop_lit'],[362,1,'food_cart_lit'],
  [567,-1,'hydrant'],[610,-1,'bus_stop_lit'],[693,-1,'food_cart_lit'],
  [766,1,'neon_billboard_lit'],[982,1,'bus_stop_lit'],[1033,-1,'hydrant'],
  [1226,1,'food_cart_lit'],[1360,-1,'bus_stop_lit'],[1396,1,'hydrant'],
  [1884,-1,'neon_billboard_lit'],[2334,1,'bus_stop_lit'],[2418,-1,'food_cart_lit'],
  [2650,1,'hydrant'],[2878,1,'food_cart_lit'],[2945,1,'bus_stop_lit'],
  [3090,-1,'neon_billboard_lit'],[3296,1,'food_cart_lit'],[3430,-1,'hydrant'],
  [3834,1,'bus_stop_lit'],[4025,-1,'hydrant'],[4270,1,'neon_billboard_lit'],
  [4325,1,'food_cart_lit'],[4580,-1,'bus_stop_lit'],[4774,1,'hydrant'],
  [4895,-1,'food_cart_lit'],[5146,-1,'bus_stop_lit'],[5353,1,'hydrant'],
  [5450,-1,'neon_billboard_lit'],[6075,1,'bus_stop_lit'],[6310,1,'food_cart_lit'],
  [6550,1,'hydrant'],[6750,1,'bus_stop_lit'],[7215,-1,'food_cart_lit'],
  [7420,1,'hydrant'],[7845,1,'bus_stop_lit'],
];

const warning = (p: SprInst) => p.name === 'sign_left' || p.name === 'sign_right';
// Full artwork widths, including the frame outside the two supporting feet.
const panelWidth: Record<string,number> = {
  neon_billboard_lit:104, neon_blade_a_lit:32, neon_blade_b_lit:34,
  neon_blade_c_lit:30, neon_blade_d_lit:36,
};
const panelRadius = (name:string,scale:number) => panelWidth[name]*scale*SPR_S/(2*ROAD_W);

// Keep a level roof along a whole block. As the road approaches the centre
// the variation between neighbouring buildings grows with the storey count.
export const MAX_NEON_FLOORS=32;
function storeys(area:District,block:number,seed:number,start:number,finish:number) {
  if(area==='strip')return 1+seed%3;
  if(area==='arcade')return 3+seed%3;
  const t=Math.max(0,Math.min(1,(block-start)/(finish-start)));
  const base=4+Math.floor(20*t*t+2*t);
  return Math.min(MAX_NEON_FLOORS,base+seed%(3+Math.floor(5*t)));
}

const pin = (s: Seg, name: string, dir: Side, x: number) => {
  const scale = PROP_INFO[name].scale;
  s.sprites.push({ name, x: dir*x, y: 0, scale, flip: name==='city_lamp_lit' && dir===1, hit: neonHit(name,scale) });
};

// The first two portals are close together. Leave their sightlines open
// even on the outside of the bend. The third leads into the tallest blocks.
export function* dressNeon(segs: Seg[], first: number, end: number, goal: number): Generator<void> {
  const length=end-first, at=(z:number)=>segs[first+z];
  const gates=[goal-first], mouths:number[]=[], exits:number[]=[];
  const candidates: [number,SprInst][]=[];
  for(let z=0;z<length;z++) {
    if(z%256===0)yield;
    const s=at(z);
    if(s.gate?.kind==='check')gates.push(z);
    if(s.tunnel && !at(z-1).tunnel)mouths.push(z);
    if(!s.tunnel && at(z-1).tunnel)exits.push(z);
    if(s.tunnel)s.neonTunnel=mouths.length as 1|2|3;
    const district: District=exits.length===0?'strip':exits.length===1?'arcade':
      exits.length===3?'canyon':gates.length===1?'boulevard':'towers';
    s.neon={z,district};
    // The global empty array is shared between segments. Never push into it.
    s.sprites=s.sprites.filter(p=>{
      if(p.name.startsWith('neon_blade')){candidates.push([z,p]);return false;}
      if(warning(p)||p.name==='crowd') {
        p.hit=neonHit(p.name,p.scale);
        if(p.name==='crowd')p.x=Math.sign(p.x)*1.73;
      }
      return true;
    });
  }

  for(const [address,kind,dir,pixels,scale] of sites) {
    const z=address<0?goal-first+address:address;
    if(z<155||z+44>=length)continue;
    const width=pixels*scale*SPR_S/ROAD_W,x=3.45+width/2;
    at(z).neonSite={kind,scale,x:x*dir};
    for(let d=kind==='hotel'?-122:-155;d<=44;d++)at(z+d).neon!.court={dir,distance:d,width,x,kind};
  }
  const inView=(z:number)=>mouths.some(i=>i-z>=0&&i-z<112)||exits.some(i=>z-i>=0&&z-i<24);
  for(let z=0;z<length;z++){
    if(z%256===0)yield;
    const s=at(z),section=s.neon!,area=section.district;
    if(s.tunnel)continue;
    // The pier occupies one left-hand opening. Towers continue along
    // the opposite pavement, past the hotel and beyond the finish.
    if(z>=5964&&z<6268)section.water=-1;
    for(const dir of [-1,1] as const){
      const court=section.court?.dir===dir?section.court:undefined;
      const right=dir>0, seed=right?s.bR:s.bL;
      // The hotel portico sits in a deep forecourt of its own high-rise.
      // Keep glass behind the entire entrance, including the red carpet.
      if(court?.kind==='hotel'){
        s.bL=0x65ac12;
        s.wallH=26*900+360;
        s.wallOff=court.x+court.width*.6;
        continue;
      }
      let back=area==='strip'?2.98:area==='canyon'?2.3:area==='towers'?2.42:2.68;
      const closed=section.water===dir||court||inView(z)||
        (area==='strip'&&(z<(right?285:104)||seed%6===1));
      // Recesses are real alleys. A dark gap cannot keep a solid tower.
      const id=closed?0:seed;
      const prev=at(z-1);
      let height=0;
      if(id){
        if(z>0&&id===(right?prev.bR:prev.bL)){
          height=right?prev.wallRH:prev.wallH;
          back=right?prev.wallROff:prev.wallOff;
        }else height=storeys(area,z,id,exits[1],goal-first)*900+360;
      }
      if(right){s.bR=id;s.wallRH=height;s.wallROff=back;}
      else {s.bL=id;s.wallH=height;s.wallOff=back;}
    }
  }

  // The wheel stands offshore, behind the parapet. The hotel garden and
  // illuminated gateposts remain outside the car's maximum lateral reach.
  at(6148).neonSite={kind:'wheel',scale:10.4,x:-8.15};
  for(const z of [38,83])at(z).neonSite={kind:'garden',scale:3.26,x:-4.12};
  at(goal-first-68).neonSite={kind:'star',scale:3.7,x:-4.28};
  at(goal-first-55).neonSite={kind:'garden',scale:3.5,x:-4.28};

  // Reserve the entire approach to a curve warning, checkpoint, tunnel or
  // marquee before adding anything tall, including a hanging neon sign.
  const space=(z:number,dir:Side,behind:number,ahead:number)=>{
    if(z<0||z>=length||at(z).tunnel||inView(z))return false;
    if(gates.some(i=>i-z<94&&i-z> -45))return false;
    const c=at(z).neon!.court;
    if(c?.dir===dir&&(c.distance<=22||c.kind==='hotel'))return false;
    for(let j=Math.max(0,z-behind);j<=Math.min(length-1,z+ahead);j++)
      for(const p of at(j).sprites)if(dir*p.x>0&&(p.hit||p.y>0||warning(p)))return false;
    return true;
  };
  for(const [z,dir,name] of kerb){
    if(!space(z,dir,18,30))continue;
    const edge=dir<0?at(z).wallOff:at(z).wallROff;
    const x=name==='hydrant'?1.54:name==='neon_billboard_lit'?
      Math.min(2.1,edge-.125-panelRadius(name,PROP_INFO[name].scale)):1.88;
    pin(at(z),name,dir,x);
  }
  // Two ceremonial spans on the cinema strip and one on the final avenue.
  for(const z of [2392,3342,7024]){
    if(z>=length||at(z).tunnel)continue;
    at(z).sprites.push({name:'neon_arch_lit',x:0,y:0,scale:2.64*ROAD_W/(256*SPR_S),flip:false,hit:0});
  }
  const last=[-200,-200];
  for(const [z,p] of candidates){
    const s=at(z),dir=p.x>0?1:-1,k=dir>0?1:0,area=s.neon!.district;
    const high=area==='towers'||area==='canyon',height=k?s.wallRH:s.wallH;
    if(area!=='boulevard'&&!high&&area!=='arcade')continue;
    if(height<4200||z-last[k]<(area==='towers'?145:84)||!space(z,dir,24,46))continue;
    const edge=k?s.wallROff:s.wallOff;
    // Mount the outer edge flush with the facade, leaving headroom below.
    p.x=dir*(edge-panelRadius(p.name,p.scale));
    p.y=Math.min(height-2600,high?2510:1660);
    s.sprites.push(p);
    last[k]=z;
  }
  yield;
  for(const dir of [-1,1] as const){
    for(let z=1746;z<Math.min(3600,length);z+=20){
      if((z-1746)%200===0)yield;
      if((z%420)<68||!space(z,dir,18,32))continue;
      pin(at(z),'neon_palm_lit',dir,1.76);
    }
    for(let z=dir<0?52:72;z<length;){
      const area=at(z).neon!.district;
      if(z%240<36)yield;
      const pier=at(z).neon!.water===dir;
      if(!(pier&&Math.abs(z-6090)<65)&&space(z,dir,19,33))pin(at(z),'city_lamp_lit',dir,pier?2.12:1.65);
      z+=pier?58:area==='strip'?52:area==='towers'||area==='canyon'?36:44;
    }
  }

  // Short, local pools of colour on the pavement, shaded before the
  // traffic. Never paint a reflection through an entrance or across a lane.
  for(let z=0;z<length;z++){
    if(z%384===0)yield;
    const s=at(z);
    for(const p of s.sprites){
      if(!p.name.startsWith('neon_blade')&&p.name!=='neon_billboard_lit')continue;
      const colour=p.name.includes('_a_')||p.name.includes('_d_')?0xf238ab:0x36dfee;
      for(let d=-11;d<=7;d++){
        const n=at(z+d);
        if(n&&!n.tunnel)n.neon!.spill={dir:p.x>0?1:-1,colour,gain:1-Math.abs(d+2)/10};
      }
    }
  }
}
