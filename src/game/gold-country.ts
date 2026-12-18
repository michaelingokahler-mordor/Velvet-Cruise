import { ROAD_W, SPR_S } from './config';
import type { SettlementKind } from './gold-settlers';
import type { LandSection } from './landscape';
import type { Seg } from './track';
import { cellRand } from './terrain';

export type RangeKind=SettlementKind|'cattle'|'gate'|'cottonwood'|'scrub'|'sandstone'|'freight';
export interface RangePlot {
  kind:RangeKind; variant:number; x:number; y:number; scale:number; width:number;
}

// z, inside edge measured from the road centre (negative is left),
// type, art variant, physical scale. The opposite sides have different
// rhythms. Leave gaps at the bends to see the ridge and outlying farms.
type Row=[number,number,RangeKind,number,number?];
const outskirts:Row[]=[
  [207,-5.7,'home',0],[306,6.25,'farm',2],[461,-4.23,'home',1],
  [682,5.25,'camp',1],[795,-7.2,'farm',0],[924,-4.7,'home',2],
  [1088,6.12,'home',3],[1284,-6.7,'farm',3],[1410,4.14,'farm',1],
  [1556,-5.21,'home',1],[1766,7.3,'farm',0],[1926,5.12,'home',2],
  [2170,-6.8,'farm',2],[2430,4.02,'home',0],[2624,-5.45,'farm',1],
  [2789,6.05,'farm',3],[3040,-6.31,'home',3],[3156,6.18,'farm',0],
  [3347,4.64,'home',1],[3509,-4.63,'camp',2],[3610,7.92,'farm',2],
  [3788,-6.65,'camp',0],[3878,4.1,'camp',3],[3995,-5.15,'home',0],
  [4125,6.6,'camp',1],[4201,-4.58,'goods',3],[4378,-6.35,'camp',2],
  [4435,5.03,'goods',0],[4552,-3.84,'camp',3],[4632,4.55,'home',3],
  [4847,-5.65,'goods',2],[4876,4.26,'camp',0],
  [5012,-5.18,'goods',3],[5042,5.78,'goods',1],[5116,-5.27,'home',2],[5193,4.19,'town',4],
];
const blocks:Row[]=[
  [5290,-5.25,'goods',0],[5330,6.45,'home',1],[5416,-3.65,'town',2],
  [5450,4.33,'home',2],[5542,-4.53,'home',0],[5697,4.2,'town',7],
  [5814,5.9,'goods',1],[5895,-3.68,'town',5],[5938,3.55,'town',1],
  [6019,-4.7,'home',3],[6146,4.69,'town',3],[6252,3.51,'town',0],
  [6320,-4.9,'town',6],[6342,6.27,'home',1],[6500,-3.54,'town',4],
  [6533,3.63,'town',2],[6706,-4.15,'town',1],[6742,6.12,'home',0],
  [6800,-3.54,'town',7],[6928,4.74,'town',5],[6953,-6.61,'home',2],
  [7128,-3.63,'town',0],[7189,4.35,'town',6],[7235,-5.66,'home',0],
  [7297,3.51,'town',3],[7383,-4.38,'town',2],[7420,5.84,'home',3],
  [7501,-5.7,'town',4],[7630,-6.41,'home',1],[7704,5.15,'town',1],
  [7851,-6.15,'town',7],[7908,5.95,'home',2],[8002,-4.25,'town',5],
  [8084,5.08,'town',6],[8175,-5.6,'home',3],
];
// Recessed yards behind the gaps along the near side of the street.
// The larger setbacks keep them visibly smaller than the shop fronts.
const alleys:Row[]=[
  [510,-7.83,'farm',1],[565,6.31,'home',3],[896,5.28,'farm',1],[1028,-5.26,'camp',0],
  [1120,-4.56,'home',0],[1321,6.24,'home',2],
  [1183,4.84,'farm',0],[1472,-7.12,'farm',2],[1532,7.19,'home',3],[1665,5.22,'home',0],
  [2684,6.72,'home',2],[2983,-5.44,'home',1],[3081,6.78,'farm',3],[3260,8.04,'farm',1],
  [3807,6.23,'home',2],[4079,-7.4,'goods',1],[4316,7.83,'camp',3],
  [4707,5.97,'town',5],[4789,7.94,'home',1],[4937,3.92,'town',0],
  [5367,-7.83,'home',0],[5507,6.67,'goods',0],[5625,7.36,'home',3],
  [5727,-7.24,'town',4],[5778,6.25,'town',2],[5863,-7.7,'home',1],
  [5991,6.32,'home',0],[6064,-7.12,'town',1],[6092,7.31,'town',7],
  [6178,-6.84,'home',2],[6195,7.48,'home',1],[6280,-7.34,'town',3],
  [6308,7.18,'town',5],[6427,-6.9,'home',0],[6464,6.83,'town',7],
  [6550,-6.45,'town',5],[6593,7.03,'home',2],[6658,-6.92,'home',3],
  [6699,7.82,'town',0],[6841,-7.72,'home',0],[6889,6.38,'town',4],
  [6932,-7.23,'town',6],[7087,-6.74,'home',1],[7156,8.28,'home',3],
  [7180,-6.98,'town',7],[7242,7.28,'town',1],[7331,-7.03,'town',4],
  [7356,6.26,'home',0],[7441,-6.62,'town',0],[7510,7.24,'town',5],
  [7580,-7.64,'home',3],[7656,7.36,'home',1],[7749,8.1,'town',6],
  [7927,-7.56,'home',2],[7994,7.2,'town',3],
];
// Set the cattle behind, and to either side of, the short return fences.
const stock:Row[]=[
  [1637,6.75,'cattle',1],[1719,-6.25,'cattle',2],[1830,-5.35,'cattle',0],
  [1951,-8.5,'cattle',3],[2066,-6.02,'cattle',1],[2116,5.46,'cattle',2],
  [2195,7.55,'cattle',0],[2278,5.1,'cattle',3],[2377,-5.57,'cattle',1],
  [2463,-7.4,'cattle',0],[2654,6.83,'cattle',1],[2735,-6.44,'cattle',2],[2885,5.84,'cattle',1],
  [2968,7.11,'cattle',3],[3104,-5.59,'cattle',0],[3335,-6.22,'cattle',3],
  [3452,5.74,'cattle',2],
];
// The transverse gate supplies its own corner post. Both sizes of gate
// have the same inset to the centre of that post in logical art pixels.
export const GATE_POST_INSET=10.5;
// Recess the two gates on the inside of the bends so the first bay
// remains visible beside the opening when approaching along the verge.
const paddocks:[z:number,side:1|-1,bays:number,entrance?:number|'corral'][]=[
  [1572,1,7],[1760,-1,12,3.67],[1987,-1,10],[2100,1,12,4.23],
  [2389,-1,8],[2806,1,13,4.07],[3074,-1,11,3.67],[3250,-1,9,'corral'],
];
const yards:Row[]=[
  [3840,4.35,'freight',0],[4172,3.82,'freight',1],[4289,-4.33,'freight',2],
  [4485,-4.33,'freight',0],[4600,3.66,'freight',2],[4813,3.8,'freight',1],
  [4991,4.24,'freight',0],[5232,-5.34,'freight',2],[5410,3.52,'freight',1],
  [5903,3.48,'freight',2],[6471,3.63,'freight',0],[7207,3.72,'freight',1],
];

export function* dressRange(at:(z:number)=>Seg,land:(z:number,side:number)=>LandSection,goal:number):Generator<void>{
  const put=([z,edge,kind,variant,scale=3.12]:Row)=>{
    const dir=Math.sign(edge),s=at(z),g=land(z,dir);
    const px=kind==='gate'?136:kind==='cottonwood'||kind==='scrub'||kind==='sandstone'||kind==='freight'?144:320;
    const width=px*SPR_S*scale;
    const x=edge+dir*width/(2*ROAD_W);
    const plot={x,scale,kind,variant,width,y:g.points[2].h};
    (s.rangePlots??=[]).push(plot);
    return plot;
  };
  for(const rows of [outskirts,blocks,stock,yards,alleys])for(const row of rows)put(row);
  yield;
  for(const [z,dir,bays,entry] of paddocks){
    const len=bays*11;
    const gate=entry==='corral'?at(z).goldSite:entry?put([z,dir*entry,'gate',0]):undefined;
    const start=gate?Math.abs(gate.x)*ROAD_W-gate.width/2+GATE_POST_INSET*gate.scale*SPR_S:5.25*ROAD_W;
    // Let a free end turn out into the field. At a gate the same curve
    // goes straight to the roadside hinge, leaving the opening clear.
    for(let d=0;d<=len;d++){
      const near=Math.max(0,1-d/24),far=Math.max(0,1-(len-d)/24);
      const x=(3.63+.12*Math.sin(d/34)+1.62*far*far)*ROAD_W+(start-3.63*ROAD_W)*near*near;
      land(z+d,dir).gold!.fence={x,bay:d,gate:!!gate&&d===0};
    }
  }
  // Cottonwoods mark wells, yards and footpaths. Keep them out of the
  // sight lines of the large signs and the coachman's gesture.
  for(const n of [-256,581,-985,1215,-1354,1490,1810,-2155,2564,-2810,3014,
    3408,-3690,4039,-4502,4950,5322,-5609,5760,-5998,6226,-6465,6688,-6772,
    -7190,7334,-7461,7682,7935]){
    put([Math.abs(n),Math.sign(n)*(4.1+2.55*cellRand(n,2068)),'cottonwood',Math.abs(n)%5,2.4+.84*cellRand(n,2069)]);
  }
  for(const dir of [-1,1]){
    for(let z=72;z<goal+200;){
      const noise=(key:number)=>cellRand(z,2140+key+dir*7);
      const town=z>5100;
      const stone=(z<1480||z>3690&&z<4530)&&noise(1)<.34;
      const gap=(town?47:23)+Math.floor((town?58:36)*noise(2));
      // Avoid bushes sprouting through steps, rolling stock and porch floors.
      const g=land(z,dir).gold!;
      if(!at(z).rangePlots&&!at(z).goldSite&&!g.path&&!g.wall&&!g.rail){
        const edge=town?3.5+noise(4)*1.8:Math.max(3.47+noise(4)*5.45,(g.fence?.x??0)/ROAD_W+.16);
        put([z,dir*edge,stone?'sandstone':'scrub',Math.floor(noise(3)*6),1.85+1.2*noise(5)]);
      }
      z+=gap;
    }
  }
}
