import { ROAD_W, SPR_S } from './config';
import { coveHeight } from './cove';
import type { LandSection } from './landscape';
import { lakeHit } from './lake-contact';
import { cellRand, vnoise } from './terrain';
import type { Seg } from './track';

export const LAKE_DOCK=4900;
export type LakeSite='islet'|'shoal'|'haven'|'camp'|'dock'|'trout';
export interface LakeSection {
  z:number;
  heading:number;
  bank:number;
  cove:number;
  ridge:number;
  meadow:number;
  gravel:number;
  site?:LakeSite;
}
const smooth=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
const patch=(z:number,a:number,b:number,d:number)=>smooth((z-a)/d)*smooth((b-z)/d);
export const LAKE_CAMPS=[2110,6340] as const;

// Use stage coordinates throughout. Different approach lengths should not
// reshuffle the forest or cause the moon to set behind a different peak.
function shore(z:number,original:number,goal:number) {
  const cove=Math.max(patch(z,145,1160,210),patch(z,2770,3400,185),
    patch(z,5100,5630,145),patch(z,6740,7350,180));
  const bank=vnoise(z/49,1326),gravel=vnoise(z/18,1331);
  let edge=2.07+.45*vnoise(z/172,1320)+cove*(.36+bank*.89);
  const dock=patch(z,LAKE_DOCK-211,LAKE_DOCK+138,51);
  const pier=patch(z,LAKE_DOCK-40,LAKE_DOCK+90,40);
  edge+=(2.1+1.45*pier-edge)*dock;
  const lawn=patch(z,goal-260,goal+310,120);
  edge+=(3.32-edge)*lawn;
  return {bank,cove,gravel,width:original+(edge-original)*smooth(z/145)};
}

function forest(g:LandSection,l:LakeSection) {
  const {z,meadow,ridge,bank}=l;
  const height=smooth(z/145)*(1-.59*meadow);
  const slope=height*(1650+1850*vnoise(z/184,1350)+2700*ridge);
  const cut=height*ridge*(410+370*bank);
  g.points[0]={x:1.39*ROAD_W,h:0};
  g.points[1]={x:3.26*ROAD_W,h:0};
  g.points[2]={x:(4.15+bank*.65)*ROAD_W,h:cut+height*210};
  g.points[3]={x:(5.95+bank*.98)*ROAD_W,h:cut+slope*.27};
  g.points[4]={x:(8.6+1.4*bank)*ROAD_W,h:slope*.87};
  g.points[5]={x:(13.7+vnoise(z/81,1369))*ROAD_W,h:slope};
  g.points[6]={x:36*ROAD_W,h:0};
  // Give each cabin a level footprint all the way to its front step.
  for(const home of LAKE_CAMPS){
    const clearing=patch(z,home-130,home+98,63);
    if(clearing)for(let k=2;k<=3;k++)g.points[k].h*=1-clearing;
  }
}

export function* dressLake(segs:Seg[],first:number,end:number,goal:number):Generator<void>{
  const at=(z:number)=>segs[first+z],length=end-first;
  const finish=goal-first;
  let heading=0;
  for(let z=0;z<length;z++){
    if(z%96===0)yield;
    const s=at(z),g=s.landscape!.left;
    const {bank,cove,gravel,width}=shore(z,1.14+s.beach,finish);
    const meadow=Math.max(patch(z,240,945,175),patch(z,1720,2260,145),
      patch(z,2720,3620,205),patch(z,4510,5100,170),patch(z,5620,6120,122),patch(z,6970,finish+370,265));
    const ridge=Math.max(patch(z,900,1650,180),patch(z,2220,2660,106),patch(z,3780,4510,165),patch(z,6090,6870,130));
    const l:LakeSection={z,heading,bank,cove,ridge,meadow,gravel};
    heading+=s.curve*.1;
    g.lake=l;
    forest(g,l);
    // The hidden forest wall used to stop the car in the middle of grass.
    // The drivable shelf is flat to the standard 3.2 limit on the left.
    s.soft=true;
    s.beach=width-1.14;
    s.sprites=s.sprites.filter(p=>{
      if(p.name.startsWith('gate'))return true;
      if(p.name==='crowd')p.x=Math.sign(p.x)*1.73;
      else if(!p.name.startsWith('sign_'))return false;
      p.hit=lakeHit(p.name,p.scale);
      return true;
    });
  }
  const mark=(z:number,kind:LakeSite)=>{at(z).landscape!.left.lake!.site=kind;};
  mark(LAKE_DOCK,'dock');
  mark(LAKE_DOCK-40,'trout');
  mark(1480,'shoal');mark(4020,'islet');mark(6710,'haven');
  const clear=(z:number,side:number,lo:number,hi:number)=>{
    for(let i=Math.max(0,z-lo);i<=Math.min(z+hi,length-1);i++){
      if(at(i).sprites.some(p=>p.x*side>0&&p.hit>0))return false;
    }
    return true;
  };
  const add=(z:number,name:string,x:number,scale:number,solid=false,flip=false)=>{
    const s=at(z),y=x<0?coveHeight(s.landscape!.left,-x*ROAD_W):0;
    s.sprites.push({name,x,y,scale,flip,hit:solid?lakeHit(name,scale):0});
  };
  const edge=(z:number)=>1.14+at(z).beach;
  const gate=(z:number)=>Math.abs(z-3660)<110||Math.abs(z-finish)<125;
  const camp=(z:number)=>LAKE_CAMPS.some(h=>z>=h-190&&z<=h+77);
  for(const [i,z] of LAKE_CAMPS.entries()){
    mark(z,'camp');
    add(z,i?'cabin_lodge_lit':'cabin_lit',-4.77,4.9,false,!!i);
    add(z+10,'lake_spruce',-6.52,5.75);
    add(z+17,'night_pine_b',-7.86,5.05);
    add(z+19,'birch',-3.59,3.62);
    add(z+43,'lake_spruce',-5.3,4.84);
    add(z-12,'snow_woodpile',-5.67,2.24);
    add(z-19,'campfire_lit',-3.65,3.23);
    add(z-35,'lake_rock',-3.92,1.5);
    add(z-68,'lantern_lit',-2.37,1.94,true);
    add(z+40,'lantern_lit',-2.26,2.1,true);
  }
  // Moorings sit in the shallows. Set the whole hull outside the waterline
  // even where the cape curves back towards it.
  for(const [k,z] of [538,1330,1740,2810,3010,3440,4120,5620,5980,6120,6600,7310].entries()){
    const scale=2.53+.48*cellRand(k,1321);
    add(z,'rowboat',edge(z)+.34+29*scale*SPR_S/ROAD_W,scale,false,k%3!==0);
  }
  for(const z of [474,552,2035,2117,2855,2914,3491,3550,4990,5028,6260,6360,7020,7070,7645,7702,7772,7926]){
    if(clear(z,1,25,65)&&Math.abs(z-LAKE_DOCK)>74)add(z,'lantern_lit',Math.min(edge(z)-.31,1.91),1.9,true);
  }
  yield;
  // Irregular groves on separate slopes. Long gaps are part of the view.
  for(let z=68;z<length-48;z+=40+Math.floor(cellRand(z,1381)*48)){
    if(z%600<157)yield;
    const l=at(z).landscape!.left.lake!;
    if(camp(z)||Math.abs(z-finish)<230)continue;
    const r=(n:number)=>cellRand(z,1390+n);
    if(l.meadow>.81&&r(1)<.31)continue;
    const birches=r(2)<.32;
    const tree=birches?'birch':'lake_spruce';
    const x=3.85+r(3)*2.1;
    add(z,tree,-x,3.28+1.33*r(4),false,r(5)>.5);
    add(z+11,birches?'birch':'night_pine_b',-x-1.24,4.29+r(6)*1.9,false,true);
    if(r(7)>.24)add(z+28,birches?'night_pine_c':'night_pine_d',-x-3.35,2.9+r(8)*1.52);
    if(l.ridge>.45){
      add(z+36,'lake_rock',-3.9-r(9)*.81,2.95+r(10)*1.22);
      add(z+19,'night_pine_d',-7.5-r(7)*1.17,4.52+r(8)*1.3);
    }
  }
  // Keep the outside of each warning free of trunks. The hollow at the
  // checkpoint and the line of sight to the finish remain open.
  for(let z=90;z<length-45;z+=29+Math.floor(cellRand(z,1440)*43)){
    if(z%700<72)yield;
    const l=at(z).landscape!.left.lake!,r=(n:number)=>cellRand(z,1441+n);
    if(gate(z)||camp(z)||Math.abs(z-finish)<245||!clear(z,-1,22,82))continue;
    if(r(1)>.25+l.meadow*.47&&(z<184||z>279)){
      const name=r(2)<.44?'lake_rock':r(3)<.47?'birch':'lake_spruce';
      const scale=(name==='lake_rock'?2.17:name==='birch'?3.09:3.72)*(.88+.32*r(4));
      add(z,name,-(1.63+lakeHit(name,scale)+r(5)*.81),scale,true,r(6)<.5);
    }
    if(r(7)<.73)add(z-9,'fern',-2.94-r(8)*.9,1.43+r(9)*.85);
  }
  for(let z=51;z<length-50;z+=19+Math.floor(cellRand(z,1490)*28)){
    if(z%600<47)yield;
    if(gate(z)||Math.abs(z-LAKE_DOCK)<225||Math.abs(z-finish)<270||!clear(z,1,15,62))continue;
    const l=at(z).landscape!.left.lake!,r=(n:number)=>cellRand(z,1500+n);
    if(l.cove>.3&&r(1)<.84){
      add(z,'reeds',edge(z)+.08,2.14+r(2)*.84);
      if(r(3)>.32)add(z+7,'reeds',edge(z+7)+.27,1.57+r(4)*.76,false,true);
      if(r(5)<.65)add(z-6,'lily',edge(z-6)+.65+r(6),1.92);
      if(r(7)<.38)add(z+12,'grass_a',edge(z+12)-.4,1.42);
    }else if(r(8)<.22){
      add(z,'lake_rock',edge(z)+.56+r(9)*1.28,1.3+r(10)*1.65);
    }
    if(l.cove>.48&&r(11)<.36&&edge(z)>2.72&&(z<705||z>818)){
      add(z,'lake_rock',edge(z)-.49,1.86+r(12)*.5,true);
    }
  }
  // Frame the mountains with a small stand beyond the banner. Keep the
  // centre clear through the celebration and the coast beyond it.
  for(const [z,x] of [[-192,-2.61],[-118,-2.29],[-49,-2.87],[64,-2.41],[161,-2.38],[-147,2.87],[-32,2.95],[76,2.93]]){
    add(finish+z,'lake_spruce',x,z===64?5.07:4.33,true,x>0);
  }
  for(const side of [-1,1]){
    for(const [i,offset] of [-172,-82,35,103,198].entries()){
      const z=finish+offset+(side>0?14:0);
      if(side<0){
        add(z,'night_pine_d',-5.12,4.28+i*.15);
        add(z+11,'lake_spruce',-3.59,i===2?4.71:3.88);
        add(z+20,'night_pine_b',-7.96,5.23);
      }else if(i===1||i===2||i===4){
        add(z,'birch',2.93,3.29,true,i===1);
        add(z+15,'fern',2.75,1.53);
      }
    }
  }
}
