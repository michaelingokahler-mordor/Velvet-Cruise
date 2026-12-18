// All distances refer to the first segment after the junction. The four
// approaches have different absolute offsets and share this exact town plan.
import { ROAD_W, SPR_S } from './config';
import type { GoldBuilding, SideStreet } from './gold-buildings';
import type { GoldFolk } from './gold-folk';
import type { LandSection } from './landscape';
import { cellRand, vnoise } from './terrain';
import type { Seg } from './track';
import { dressRange } from './gold-country';

export type PrairieArt='ranch'|'herd'|'welcome'|'corral';
export type GoldKind=GoldBuilding|SideStreet|PrairieArt|GoldFolk|'hoist'|'engine'|'tower'|'tank'|'points'|'buffer'|'coach';
export interface GoldSite {
  kind:GoldKind;
  x:number; y:number; scale:number; width:number;
}
export interface GoldSurface {
  z:number; step:number; grass:number; ledge:number;
  boards:number; path:number;
  rail?:{main:number; siding?:number};
  fence?:{x:number; bay:number; gate?:boolean};
  wall?:{x:number; height:number; panel:number; length:number; tone:number};
  pennants?:number;
}

const ease=(v:number)=>{const a=Math.max(0,Math.min(1,v));return a*a*(3-2*a);};
const stretch=(z:number,a:number,b:number,l:number)=>ease((z-a)/l)*ease((b-z)/l);

// The hat follows the approaching car. Pausing the race freezes the gesture.
export function hatPose(distance:number):number {
  const phase=ease((128-distance)/45)*ease((distance-43)/26);
  return Math.round(phase*4);
}

// Track centres in road half-widths. The front wheel plane sits one
// half-gauge towards the road from the centre of the engine-house siding.
export const halfGauge=.46, engineStart=4758, tankStop=4827;
export const railHeight=(projection:number)=>Math.max(1.05,125*projection);
const siding=6.9;
const easeTrack=(z:number,start:number,end:number)=>{
  const t=Math.max(0,Math.min(1,(z-start)/(end-start)));
  return t*t*(3-2*t);
};
function railBed(z:number) {
  // The main line comes into view behind the last camp and ends at the depot.
  const main=4.24+7.86*(1-easeTrack(z,4470,4646));
  if(z<4652||z>4847)return {main};
  const spur=main+(siding-main)*easeTrack(z,4652,4735)+.95*easeTrack(z,4802,4847);
  return {main,siding:spur};
}

type Lot=[number,GoldKind,1|-1,number,number?];
const lots:Lot[]=[
  // z, feature, side, scale, optional setback in road half-widths
  [442,'welcome',1,3.8],
  [1925,'herd',-1,3.18,4.67],
  [2620,'ranch',1,4.15],
  [3250,'corral',-1,3.2,3.72],
  [4340,'hoist',1,4.15],
  [4652,'points',-1,3.25,5.1],
  [engineStart,'engine',-1,4.55,siding-144*SPR_S*4.55/ROAD_W],
  [tankStop,'tank',-1,5.1,8.35],
  [4940,'station',-1,3.95,5.14],
  [5246,'buffer',-1,3.45,4.24-55*SPR_S*3.45/ROAD_W],
  [5590,'stable',1,3.85],
  [5664,'yard',-1,3.3,3.8],
  [5795,'smith',-1,3.85],
  [6055,'store',1,3.85],
  [6117,'bakery',-1,3.3,3.65],
  [6230,'hotel',-1,3.85],
  [6383,'barber',-1,3.4],
  [6420,'post',1,3.8],
  [6610,'sheriff',-1,3.85],
  [6654,'laundry',1,3.3,3.86],
  [6818,'saloon',1,4],
  [6870,'saddle',-1,3.4],
  [7010,'photo',-1,3.35],
  [7048,'coach',1,4.35],
  [7102,'bank',1,4.5,4.16],
  [7295,'print',-1,3.5],
  [7590,'chapel',1,3.75],
];
const widths:Partial<Record<GoldKind,number>>={
  hoist:224,engine:288,tower:136,tank:136,points:48,buffer:110,coach:224,herd:320,ranch:224,welcome:160,corral:192,
  yard:272,bakery:272,barber:272,laundry:272,saddle:272,photo:272,print:272,chapel:272,
};
// Inward-facing wall behind the false front: eave height in art pixels,
// depth in segments and cladding palette. The depot has a wider platform.
const blocks:Partial<Record<GoldKind,[number,number,number]>>={
  station:[72,39,2],stable:[63,36,0],smith:[59,26,1],store:[84,32,2],
  hotel:[122,46,3],post:[65,26,2],sheriff:[79,34,3],saloon:[111,41,0],bank:[90,38,1],
  bakery:[56,22,1],barber:[61,29,2],laundry:[48,31,3],saddle:[49,25,0],
  photo:[64,26,0],print:[59,33,1],chapel:[64,34,3],
};
// A figure a few metres in front of a porch can hide its sign. Keep the
// people on the near end of the plot, separated from the facade in depth.
const residents:[number,GoldFolk,1|-1,number,number?][]=[
  [4319,'miner',1,3.54],
  // The luggage cart stands on the depot platform, clear of the main line.
  [4927,'porter',-1,3.2,5.19],
  [5553,'cowboy',1,3.48],
  [6202,'lady',-1,3.37],
  [6787,'band',1,3.44],
  [7812,'photographer',1,3.55],
];

function surface(g:LandSection,z:number,side:number,goal:number) {
  const east=side>0,key=east?3520:3720,p=g.points;
  const noise=(period:number,offset:number)=>vnoise(z/period,key+offset);
  const ledge=noise(19,1),step=cellRand(z,key+2);
  const grass=stretch(z,850,3680,700)*(.53+.47*noise(115,9));
  const boards=east?Math.max(stretch(z,5470,5880,21),stretch(z,5960,6912,31),stretch(z,6975,7370,32),stretch(z,7450,goal+230,32))
    :Math.max(stretch(z,4860,5030,23),stretch(z,5100,5310,23),stretch(z,5620,5980,27),stretch(z,6020,6790,27),stretch(z,6810,goal+191,24));
  // Keep the entire basin below eye level. Banks at the waste heaps and
  // arroyo live beyond the last building plot, not at the road shoulder.
  const bank=east?stretch(z,940,1160,82)+stretch(z,4040,4410,125):stretch(z,650,875,110);
  const hill=(90+310*noise(174,6)+110*ledge+410*bank)*ease(z/135);
  const deck=boards*125;
  // Flat pads across the entire footprint. The first rise is beyond the
  // drivable verge. The small step is the exposed edge of the boardwalk.
  p[0]={x:1.415*ROAD_W,h:0};
  p[1]={x:(1.92-.12*boards)*ROAD_W,h:0};
  p[2]={x:3.36*ROAD_W,h:deck};
  p[3]={x:13*ROAD_W,h:deck};
  p[4]={x:(15.4+noise(72,7))*ROAD_W,h:hill*.45};
  p[5]={x:(19.3+3.1*noise(118,8))*ROAD_W,h:hill};
  g.cutting=0;
  g.gold={z,step,grass,ledge,boards,path:0};
  if(!east&&z>=4470&&z<=5246)g.gold.rail=railBed(z);
  const endRun=z-goal-(east?6:-45);
  if(endRun>=0&&endRun<=160)g.gold.pennants=endRun;
  if(!east&&z>=7450&&z<=7570)g.gold.pennants=z-7450;
}

// Width at the base of the painted object in logical pixels. A cactus arm,
// a wheel shadow or the wide face of a sign is not part of the footprint.
const feet={red_rock:47,saguaro:10,cactus:14,gas_lamp_lit:7,sign_left:6,sign_right:6,
  barrels:32,haybale:23,hitch_rail:54,mine_cart:39,tele_pole:5,wagon:55,pump_windmill:29};
const radius=(name:keyof typeof feet,scale:number)=>feet[name]*scale*SPR_S/(2*ROAD_W);

export function* dressGold(segs:Seg[],first:number,end:number,finish:number):Generator<void>{
  const goal=finish-first,at=(z:number)=>segs[first+z];
  const land=(z:number,side:number)=>(side>0?at(z).landscape!.right:at(z).landscape!.left)!;
  for(let z=0;z<end-first;z++){
    if(z%128===0)yield;
    surface(land(z,-1),z,-1,goal);
    surface(land(z,1),z,1,goal);
    // Both sides are open. Don't collide with the old invisible left wall.
    at(z).soft=true;
    for(const p of at(z).sprites){
      if(p.name==='sign_left'||p.name==='sign_right')p.hit=radius(p.name,p.scale);
      if(p.name==='crowd')p.hit=.21;
    }
  }
  const plan:Lot[]=[...lots,[goal-74,'tower',-1,5.25]];
  for(const [z,kind,side,scale,edge=3.48] of plan){
    const g=land(z,side),width=(widths[kind]??192)*SPR_S*scale;
    const x=edge+width/(2*ROAD_W);
    at(z).goldSite={kind,width,x:x*side,scale,y:g.points[2].h};
    const block=blocks[kind];
    if(block){
      const [eave,length,tone]=block;
      const inset=kind==='station'||kind==='post'?46:28;
      for(let panel=0;panel<length;panel++)land(z+panel,side).gold!.wall={
        x:edge*ROAD_W+inset*scale*SPR_S,height:eave*scale*SPR_S,panel,length,tone,
      };
    }
    if(kind==='herd')continue;
    for(let d=-26;d<=26;d++){
      const apron=land(z+d,side).gold!;
      apron.path=Math.max(apron.path,ease((26-Math.abs(d))/14));
    }
  }
  for(const [z,kind,side,scale,edge=3.4] of residents){
    const width=104*scale*SPR_S,g=land(z,side);
    at(z).goldSite={kind,width,x:side*(edge+width/(2*ROAD_W)),scale,y:g.points[2].h};
  }
  yield;
  const clear=(z:number,side:number,before:number,after:number)=>
    !plan.some(([i,,dir])=>dir===side&&z>=i-before&&z<=i+after);
  const place=(z:number,name:keyof typeof feet|'tumbleweed'|'desert_bush',side:number,x:number,scale:number,flip=false)=>{
    const s=at(z);
    let hit=name==='tumbleweed'||name==='desert_bush'?0:radius(name,scale);
    // The mirrored boulder has a sloping foot on its road-facing edge.
    if(name==='red_rock'&&flip)hit*=.75;
    if(x-hit<1.41||x+hit>=(side<0?s.wallOff:3.2))return;
    const gap=name==='saguaro'?18:7;
    for(let i=z-gap;i<=z+gap;i++)if(at(i).sprites.some(p=>p.x*side>0))return;
    s.sprites.push({name,x:x*side,y:0,scale,hit,flip});
  };
  // Ranch yards, sidings, then goods delivered to individual porches.
  place(1125,'red_rock',-1,2.38,1.94);
  place(2470,'pump_windmill',1,2.76,3.1);
  place(2672,'haybale',1,2.2,2.1);
  place(3090,'wagon',-1,2.05,2.35);
  place(3312,'haybale',-1,1.8,2.25);
  place(3985,'mine_cart',1,2.32,2.5);
  place(4092,'barrels',1,2.24,2.2);
  place(4418,'mine_cart',1,1.91,2.22,true);
  place(5148,'barrels',1,2.16,2.12);
  place(5260,'wagon',-1,1.73,2.14,true);
  place(5650,'hitch_rail',1,1.86,2.12);
  place(5834,'barrels',-1,1.72,2);
  place(6148,'wagon',1,1.9,1.9);
  place(6312,'hitch_rail',-1,1.73,2);
  place(6477,'barrels',1,1.75,2.16);
  place(6866,'hitch_rail',1,1.86,2.04);
  place(7368,'wagon',1,2.19,2.25,true);
  // Keep the approaches to the musicians, coach and finish free.
  for(const z of [-371,873,1264,-1590,2023,-2744,3114,-3410,3711,4509,-4972,5364,-5687,-6032,6331,-6494,6648,-7421]){
    const side=Math.sign(z),i=Math.abs(z);
    place(i,'wagon',side,side<0?1.74:2.33,1.9+.3*cellRand(i,4561),side<0);
  }
  for(const z of [-288,529,-954,-1340,1454,1731,-2224,2402,-2703,2859,3371,-3669,3902,-4441,4730,4989,-5352,5596,-5965,-6359,6879,7661]){
    place(Math.abs(z),Math.abs(z)<3500?'haybale':'barrels',Math.sign(z),z<0?1.71:2.11,2.05);
  }
  place(972,'pump_windmill',-1,1.8,2.22);
  place(1710,'pump_windmill',1,2.42,2.72);
  place(3423,'pump_windmill',-1,1.82,2.35);
  for(const z of [3980,4034,4087,4141,4195,4249,4304])place(z,'tele_pole',-1,1.81,2.25);
  for(const side of [-1,1]){
    let z=side<0?5098:5129;
    for(let j=0;z<goal+180;j++){
      if(clear(z,side,73,15)&&Math.abs(z-goal)>55)
        place(z,'gas_lamp_lit',side,1.7,2.06+.14*cellRand(j,4012),side>0);
      z+=35+Math.floor(cellRand(j,4019+side)*29);
    }
  }
  yield;
  yield* dressRange(at,land,goal);
  // Break the prairie into washes, leaving the approaches to the old
  // collision sites and the checkpoint clear. Cluster by terrain, not by lane.
  for(const side of [-1,1]){
    const key=side>0?3960:3970;
    for(let z=34;z<5370;z++){
      if(z%256===0)yield;
      if(Math.abs(z-3660)<53||z<205||Math.abs(z-1125)<45||!clear(z,side,105,37))continue;
      const n=cellRand(z,key),u=cellRand(z,key+1);
      const wash=vnoise(z/64,key+2);
      if(n>.065||wash<.24)continue;
      const x=1.6+u*(side>0?.97:.32);
      if(n<.012&&wash>.48)place(z,'saguaro',side,x,1.68+u*1.03,u>.5);
      else if(n<.025&&wash>.64){
        // Only the dry stream beds bring boulders close to the road.
        place(z,'red_rock',side,side<0?1.74:Math.max(x,1.74),1.55+u*.72,u>.5);
      }
      else if(n<.039)place(z,'cactus',side,x,1.37+u*.67,u>.4);
      else if(n>.044)place(z,n>.062?'tumbleweed':'desert_bush',side,x,1.22+.85*u,u>.4);
    }
  }
}
