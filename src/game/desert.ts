import { ROAD_W, SPR_S } from './config';
import { coveHeight } from './cove';
import { desertHit } from './desert-contact';
import type { LandSection } from './landscape';
import { cellRand, vnoise } from './terrain';
import type { Seg } from './track';

export const DESERT_STATION=6230;
export type Formation='terrace'|'needle'|'twins'|'arch';
export interface DesertSite { kind: Formation|'station'; x:number; y:number; scale:number }
export interface DesertSurface {
  z:number;
  wash:number;
  pale:number;
  bed:number;
  ripple:number;
  apron:number;
}

function smooth(t:number) {
  const x=Math.max(0,Math.min(1,t));
  return x*x*(3-2*x);
}
const windowAt=(z:number,a:number,b:number,d:number)=>smooth((z-a)/d)*smooth((b-z)/d);

// The riverbed winds along the foot of the rise. Beyond the floodplain
// only low drifts separate the road from the distant sandstone shelves.
export function carveDesert(g:LandSection,z:number,length:number,right:boolean):void {
  const key=right?8301:9351;
  const noise=(period:number,i:number)=>vnoise(z/period,key+i);
  const relief=smooth(z/84)*smooth((length-345-z)/210);
  const wash=(1-smooth((z-(right?660:875))/445))*relief;
  const pale=smooth((z-5100)/1430);
  const bed=.18+.64*noise(81,8);
  const ripple=noise(26,3);
  const apron=right?windowAt(z,DESERT_STATION-108,DESERT_STATION+64,32):0;
  g.desert={z,wash,pale,bed,ripple,apron};
  const basin=Math.max(windowAt(z,1180,2260,200),windowAt(z,2780,3500,100),windowAt(z,4270,4990,220));
  const bluff=right?windowAt(z,2220,2720,152):windowAt(z,3620,4150,138);
  const shelf=relief*(1-basin*.79)*(1-apron);
  const outer=shelf*(450+880*noise(163,7)+310*noise(64,5)+pale*700);
  const cut=shelf*(620+930*noise(60,4))*wash;
  const lip=120+160*ripple+550*bluff;
  const p=g.points;
  // Keep the whole playable run-off level. The shallow, stony channel
  // is outside it. Flatten the full width of the service station apron.
  p[0]={x:1.39*ROAD_W,h:0};
  p[1]={x:3.24*ROAD_W,h:0};
  p[2]={x:(3.9+1.4*bed)*ROAD_W,h:shelf*lip+cut*.28};
  p[3]={x:(5.4+1.65*bed)*ROAD_W,h:shelf*(140+100*ripple+bluff*820)};
  p[4]={x:(8.2+1.85*noise(88,1))*ROAD_W,h:outer+cut+bluff*1300};
  p[5]={x:(13.5+noise(86,2))*ROAD_W,h:outer*.6+cut*.45};
  p[6]={x:37*ROAD_W,h:0};
}

// Each outcrop has its own depth. Its apron sits in front of the distant
// skyline but behind the drivable verge. Width of the artwork is 208 px.
const outcrops:[number,Formation,number,number][]=[
  [560,'terrace',-9.2,8.35],[680,'needle',-15.5,9.2],[893,'twins',11.3,7.8],
  [1870,'needle',12,9.2],[1980,'twins',15.8,11],[2130,'terrace',-12.6,8.5],
  [2620,'terrace',-8.6,8.8],[2750,'needle',-15,10.6],
  [3680,'twins',10.6,10.2],[3990,'terrace',-9.7,9.3],
  [4400,'arch',9.2,10.8],[4590,'terrace',-11.8,8.5],
  [5220,'twins',-10.9,9.4],[5460,'needle',11,10.7],[5730,'terrace',-9.6,9.1],
];

export function* dressDesert(segs:Seg[],first:number,end:number):Generator<void>{
  const at=(z:number)=>segs[first+z],length=end-first;
  for(let z=0;z<length;z++) {
    if(z%256===0)yield;
    const s=at(z);
    // Keep the physical nose sign and both gates. The fork gets its
    // own scenery later, independently of the preselected branch.
    s.sprites=s.sprites.filter(p=>{
      if(p.name==='gate'||p.name==='fork_sign'||p.name==='crowd')return true;
      if(p.name.startsWith('sign_')){
        p.hit=desertHit(p.name,p.scale);
        return true;
      }
      return false;
    });
  }
  for(const [z,kind,x,scale] of outcrops){
    if(z>=length)continue;
    const s=at(z),g=(x<0?s.landscape!.left:s.landscape!.right)!;
    const edge=Math.abs(x)*ROAD_W-104*scale*SPR_S;
    const y=Math.min(coveHeight(g,edge),coveHeight(g,edge+208*scale*SPR_S),coveHeight(g,Math.abs(x)*ROAD_W));
    s.desertSite={kind,x,y:y-2*scale*SPR_S,scale};
  }
  if(length>DESERT_STATION)at(DESERT_STATION).desertSite={kind:'station',x:0,y:0,scale:1};
  const busy=(z:number,dir:number,lo:number,hi:number)=>{
    for(let i=z-lo;i<=z+hi;i++)if(at(i).sprites.some(p=>p.x*dir>0&&p.hit>0))return true;
    return false;
  };
  // Small asymmetric stands of living cactus, with clear ground between.
  // Reserve the inside of every warning, the last petrol stop and the fork.
  for(const dir of [-1,1]){
    const key=dir===1?814:850;
    for(let z=dir>0?93:70;z<length-795;z+=19+Math.floor(cellRand(z,key)*24)){
      if(z%380<43)yield;
      if(Math.abs(z-3360)<105||(dir>0&&z>DESERT_STATION-215&&z<DESERT_STATION+85))continue;
      const s=at(z),g=(dir<0?s.landscape!.left:s.landscape!.right)!;
      const {wash,pale}=g.desert!;
      const rand=(n:number)=>cellRand(z,key+n);
      const bloom=vnoise(z/168,key+82);
      const empty=(z>1140&&z<1560)||(z>2830&&z<3260)||(z>4580&&z<4860);
      const tall=!empty&&pale<.84&&bloom>.42&&wash<.8;
      if(!empty&&!busy(z,dir,25,55)&&rand(1)<.64){
        const name=tall&&rand(2)<.68?'saguaro':rand(3)<.38?'cactus':rand(4)<.7||pale>.6?'red_rock':'mesa_rock';
        const scale=(name==='saguaro'?2.48:name==='cactus'?1.82:name==='red_rock'?1.87:2.96)*(.84+.3*rand(5));
        const hit=desertHit(name,scale),x=1.58+hit+rand(6)*.72;
        s.sprites.push({name,x:x*dir,y:0,scale,flip:rand(7)<.5,hit});
      }
      if(busy(z,dir,8,21))continue;
      const accent=(dz:number,name:string,x:number,scale:number)=>{
        const t=at(z+dz),land=(dir<0?t.landscape!.left:t.landscape!.right)!;
        const y=coveHeight(land,x*ROAD_W)-(name==='red_rock'?4:1)*scale*SPR_S;
        t.sprites.unshift({name,x:dir*x,y,scale,hit:0,flip:rand(10+dz)<.5});
      };
      if(!empty&&rand(8)<.68){
        if(tall&&rand(9)<.55)accent(6,'saguaro',4.4+rand(14)*1.8,2.4+rand(15));
        else if(rand(9)<.65||wash>.45)accent(7,'red_rock',4.3+rand(10)*1.75,1.3+rand(11)*1.15);
        else accent(7,'cactus',4+rand(12)*1.2,1.45+rand(13)*.45);
      }
      if(rand(16)<(empty?.22:.72))accent(-5,rand(17)<.14?'tumbleweed':'desert_bush',2.45+rand(18)*1.5,(1.25+.8*rand(19))*(1-pale*.44));
    }
  }
}
