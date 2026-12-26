// Vineyard Valley. All distances are measured from the start of the valley,
// so the approach road and the two possible exits share the same landmarks.
import { rgb, type Col } from '../core/fb';
import { cellRand, vnoise } from './terrain';
import type { LandSection } from './landscape';
import type { Seg, SprInst } from './track';
import type { BuildingKind } from './vineyard-buildings';
import { fitRoadsideBase } from './roadside-contact';

type Add = (i:number, name:string, x:number, scale:number, right:boolean, flip?:boolean)=>void;
type Plot = (target:number, names:string[], right:boolean, scale:number, band:number, street:boolean, footprint?:number)=>void;
type Band = (k:number, a:number, b:number, c:number, d:number, color:Col)=>void;
export type Verge = 'vine'|'straw'|'stone'|'gate'|'bank';
export interface VineyardSection {
  z:number;
  verge:Verge;
  field?:Parcel;
  lean:number;
  lane:number;
}
interface Parcel {
  start:number;
  end:number;
  direction:number;
  leaves:Col;
  sun:Col;
  earth:Col;
}

const field=(start:number,end:number,direction:number,gold=false):Parcel=>({
  start,end,direction, leaves:rgb(gold?0x747c3b:0x526c39),
  sun:rgb(gold?0xacaa4e:0x829444), earth:rgb(gold?0xb39555:0x9a8b4e),
});
// Leave the outer side open through the village and between the holdings.
const west=[
  field(525,715,1),field(1260,1565,-1,true),field(1795,2105,1),
  field(2480,2770,-1),field(3580,3930,-1,true),field(4160,4550,1),
  field(4785,5060,-1),field(5245,5580,1,true),field(6130,6290,-1),
];
const east=[
  field(290,485,-1,true),field(800,1090,1),field(1640,1900,1,true),
  field(2220,2450,-1),field(2780,2985,1,true),field(3670,4100,1),
  field(4250,4390,-1),field(4505,4800,1,true),field(4990,5230,-1),
  field(5430,5740,1),field(6270,6520,-1,true),field(6750,6930,1),
];
function vergeAt(z:number,right:boolean,parcel?:Parcel):Verge {
  if(z>6960)return 'stone';
  if(z>3200&&z<3370&&!right || right&&z>4390&&z<4505) return 'stone';
  if(!right&&z>5700&&z<6880&&!parcel) {
    if([5780,5940,6055,6330,6690,6795].some(at=>Math.abs(at-z)<10))return 'gate';
    return z%185<112?'stone':'bank';
  }
  if(parcel) {
    const d=z-parcel.start;
    if(Math.abs(d-13)<8)return 'gate';
    return d%115<87?'vine':'stone';
  }
  return vnoise(z/88,right?2251:2252)<.36?'stone':z<1820?'straw':'bank';
}

// Assign one use to each existing estate frontage. The road side and the
// service yard have complementary silhouettes even around the last hairpin.
export function estateFront(z:number,p:SprInst):BuildingKind {
  if(!p.hit)return z<3300?'cellar':z<6000?'cottage':z<6250?'press':z<6500?'cellar':'chapel';
  if(z>3300&&z<3340)return 'manor';
  if(z>5700&&p.x<0) {
    if(z<5820||z>=6690&&z<6705)return 'press';
    if(z<5900||z>6760&&z<6780)return 'cottage';
    if(z>5938&&z<5970||z>6705&&z<6730)return 'cellar';
  }
  if(Math.abs(z-2110)<6||Math.abs(z-3905)<6||Math.abs(z-5177)<6)return 'cellar';
  return 'wall';
}

export function vineyardView(z:number,right:boolean):boolean {
  return right ? z>3050&&z<3132||z>4380&&z<=4472 : z>3210&&z<3315||z>6550&&z<6635;
}

// Only the landmark is a mill. Other slots carry smaller roadside objects.
export function millSite(z:number,right:boolean,solid:boolean) {
  if(right&&z>3110&&z<3150)return 'windmill';
  const tree=cellRand(z,right?2390:2385)<.5;
  if(solid&&vineyardView(z,right))return tree?'bush_f':'bush_c';
  return tree?'olive':'point_rock_c';
}

// Shared by the painter and impacts. A barrel slot can contain rock or scrub.
export function vineyardObject(p:SprInst,z:number):string {
  const name=p.name, right=p.x>0;
  if(name==='windmill')return millSite(z,right,!!p.hit);
  if(!p.hit)return name;
  const choice=cellRand(z,right?2390:2385);
  if(vineyardView(z,right)&&['olive','cypress_tall','barrels','haybale'].includes(name))
    return choice<.5?'bush_f':'bush_c';
  if(name==='cypress_tall'&&(z<1700&&choice<.74||z>6900||choice<.24))return 'bush_e';
  if(name==='barrels'||name==='haybale') {
    if(name==='barrels'&&!right&&(z>3315&&z<3345||z>5700&&z<6065||z>6660&&z<6810))return name;
    if(name==='haybale'&&z<1550&&choice<.4)return name;
    return choice<.28?'rock_b':choice<.7?'bush_c':'bush_f';
  }
  return name;
}

export function fitVineyardProps(s:Seg,z:number):void {
  for(const p of s.sprites) {
    if(!p.hit)continue;
    if(p.name==='windmill'&&millSite(z,p.x>0,true)==='olive')fitRoadsideBase(p,'olive',66/72);
    if(p.name==='winery') {
      const kind=estateFront(z,p);
      // Exclude the transparent ends of the 152 px press and cottage.
      if(kind==='press'||kind==='cottage')p.hit*=138/152;
    }
  }
}

export function carveVineyard(g:LandSection,z:number,right:boolean):void {
  const local=right?east:west,parcel=local.find(p=>z>=p.start&&z<p.end);
  const v:VineyardSection={z,verge:vergeAt(z,right,parcel),field:parcel,lean:0,lane:-1};
  g.vineyard=v;
  // Ease the whole slope up before the first row and back into grass beyond
  // the last one. Shelves share their vertices with the surrounding hills.
  const hill=parcel??local.find(p=>z>p.start-64&&z<p.end+64);
  if(!hill)return;
  const u=(z-hill.start)/(hill.end-hill.start);
  const t=Math.max(0,Math.min(1,1+Math.min(z-hill.start,hill.end-z)/64));
  const lift=t*t*(3-2*t)*(.86+.26*vnoise(z/126,right?2240:2241));
  g.points[2].h+=lift*1510;
  g.points[3].h+=lift*1970;
  g.points[4].h+=lift*2090;
  v.lean=(u-.5)*hill.direction*.29+.025*Math.sin(u*6);
  // A diagonal cart track traverses all three terraces at each field head.
  v.lane=(z-hill.start-5)/10;
}

const chalk=rgb(0xdaba7d),rut=rgb(0xb59058),shade=rgb(0x5b5e32);
export function vineyardFace(a:VineyardSection,b:VineyardSection,k:number,band:Band,detail:boolean):void {
  const p=a.field;
  if(!p||b.field!==p)return;
  const lane=a.lane-k+1;
  if(lane<1.38 && lane>-.46) {
    const edge=(x:number)=>Math.max(0,Math.min(1,x));
    band(k,edge(lane-.34),edge(lane+.34),edge(lane-.24),edge(lane+.44),rut);
    band(k,edge(lane-.25),edge(lane+.28),edge(lane-.15),edge(lane+.38),chalk);
    return;
  }
  if(lane<=1.38)return;
  band(k,0,1,0,1,p.earth);
  const rows=k===2?2:3;
  for(let j=0;j<rows;j++){
    const u=(j+.21)/rows+a.lean*.32,w=(j+.21)/rows+b.lean*.32;
    const d=.54/rows;
    band(k,u,u+d,w,w+d,p.leaves);
    if(detail)band(k,u+d*.71,u+d,w+d*.71,w+d,p.sun);
  }
  if(detail)band(k,0,.033,0,.033,shade);
}

export function* dressVineyard(segs:Seg[],first:number,end:number,add:Add,plot:Plot):Generator<void>{
  // A service lane, a single tractor at harvest, then the houses on the
  // inside of the final bend. No building plots on the other side of town.
  plot(first+4472,['vineyard_tractor'],true,2.95,1,true,128);
  plot(first+3240,['winery'],false,3.55,2,true);
  plot(first+5850,['winery','barrels'],false,3.5,2,true);
  plot(first+6080,['winery','olive'],false,3.1,1,true);
  plot(first+6325,['winery','barrels'],false,3.1,1,true);
  plot(first+6635,['winery'],false,3.8,1,true);
  yield;
  for(const right of [false,true]) {
    const ground=(z:number)=>(right?segs[first+z].landscape!.right:segs[first+z].landscape!.left)!;
    for(const field of right?east:west) {
      // The plants stand on the same tilted soil strips as the painted rows.
      for(let z=field.start+44;z<field.end-3;z+=9) {
        const g=ground(z);
        if(g.plot)continue;
        for(let row=0;row<3;row++) {
          const u=(row+.43)/3+g.vineyard!.lean*.32;
          add(first+z,'vines',g.points[1].x+(g.points[2].x-g.points[1].x)*u,1.98+.13*row,right,field.direction<0);
        }
      }
      yield;
    }
    const seed=right?2310:2280;
    for(let n=0,z=right?140:70;z<Math.min(end-first-65,6950);n++,z+=72+Math.floor(cellRand(n,seed)*102)) {
      if(n%14===0)yield;
      const s=segs[first+z],g=ground(z),inside=right?s.curve>0:s.curve<0;
      if(g.plot||g.vineyard!.field||Math.abs(z-4472)<100||z>3030&&z<3400||!right&&z>6490&&z<6650)continue;
      if(!inside&&cellRand(n,seed+1)<.64)continue;
      const count=2+Math.floor(cellRand(n,seed+2)*4);
      const near=inside?1:2;
      for(let j=0;j<count;j++){
        const a=z+10*j+Math.floor(cellRand(z+j,seed+3)*7);
        const site=ground(a);
        if(site.plot||site.vineyard!.field)continue;
        const x=site.points[near].x+1250+cellRand(a,seed+4)*5500;
        const tree=z<1750||j<2?'olive':j===3?'stone_pine':'cypress_tall';
        add(first+a,tree,x,2.7+cellRand(a,seed+6)*1.8,right,j%2===0);
        if(j===0)add(first+a-6,'bush_e',x-1150,2.3,right);
        if(j===2)add(first+a+5,'point_rock_c',x+900,1.75,right,true);
      }
    }
  }
  for(const z of [3174,3196,3218,3240,3262,3284]) {
    const g=segs[first+z].landscape!.left;
    add(first+z,'cypress_tall',g.points[1].x+1300,3.65,false);
  }
}
