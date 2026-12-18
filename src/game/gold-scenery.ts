import { mix, rgb, type Spr } from '../core/fb';
import type { DrawSurface } from '../core/draw-surface';
import { HORIZON } from './config';
import { cellRand } from './terrain';
import { goldBuilding, goldSideStreet } from './gold-buildings';
import { goldCoach } from './gold-coach';
import { goldFolk } from './gold-folk';
import { cattleArt, prairieArt, ranchGate } from './gold-prairie';
import { settlementArt } from './gold-settlers';
import { vergeArt } from './gold-verge';
import type { RangePlot } from './gold-country';
import { goldRail } from './gold-rail';
import { hatPose, type GoldKind } from './gold-rush';

export function rangeArt({kind,variant}:RangePlot,density:1|2):Spr {
  switch(kind){
    case 'cattle':return cattleArt(variant,density);
    case 'gate':return ranchGate(density);
    case 'cottonwood':case 'scrub':case 'sandstone':case 'freight':return vergeArt(kind,variant,density);
    default:return settlementArt(kind,variant,density);
  }
}

export function goldArt(kind:GoldKind,density:1|2,distance:number):Spr {
  switch(kind){
    case 'yard':case 'bakery':case 'barber':case 'laundry':case 'saddle':case 'photo':case 'print':case 'chapel':
      return goldSideStreet(kind,density);
    case 'cowboy':case 'lady':case 'porter':case 'photographer':case 'miner':case 'band':
      return goldFolk(kind,density);
    case 'coach':return goldCoach(hatPose(distance),density);
    case 'engine':case 'tower':case 'tank':case 'hoist':case 'points':case 'buffer':return goldRail(kind,density);
    case 'ranch':case 'welcome':case 'herd':case 'corral':return prairieArt(kind,density);
    default:return goldBuilding(kind,density);
  }
}

const cache=new WeakMap<Spr,Spr>();
/** Long, torn sunset clouds keep their place on the existing sky panorama.
 * Leave the original stars, sun and halo free of foreground detail. */
export function goldSky(src:Spr):Spr {
  const prior=cache.get(src);
  if(prior)return prior;
  const {w,h,density:d=1}=src,data=src.data.slice();
  const [plum,mauve,rose,orange,peach]=[0x46204e,0x793059,0xbb4658,0xf67c4e,0xffbf6a].map(rgb);
  // Soften the horizontal bands behind the clouds, without moving the disc.
  for(let y=9*d;y<Math.min(h,56*d);y++)for(let x=0;x<w;x++){
    const i=y*w+x;
    const light=mix(src.data[i-2*d*w],src.data[i+2*d*w],.5);
    data[i]=mix(data[i],light,.48);
  }
  function bank(edge:number,knots:number[],high:boolean){
    for(let i=0;i<knots.length-2;i+=2){
      const a=knots[i]*d,b=knots[i+2]*d;
      for(let x=a;x<b;x++){
        const span=knots[i+1]+(knots[i+3]-knots[i+1])*(x-a)/(b-a);
        const floor=Math.round((edge+.56*Math.sin(.11*x/d)+.36*Math.cos(.26*x/d))*d);
        const start=floor-Math.round(d*span);
        for(let y=start;y<floor;y++){
          const idx=y*w+x,depth=(floor-y)/d;
          const glint=depth<=1&&Math.sin(.21*x/d)>.06;
          const c=high?(glint?rose:depth<2?mauve:plum):(glint?peach:depth<2?orange:depth<4?rose:mauve);
          data[idx]=mix(data[idx],c,.79);
        }
      }
    }
  }
  bank(25,[5,0,45,2,68,6,78,5,92,9,119,4,126,5,164,1,206,0],true);
  bank(22,[240,0,271,1,301,4,322,3,358,0],true);
  bank(31,[404,0,444,2,474,4,485,3,502,7,516,8,537,4,553,5,597,1,626,0],true);
  bank(44,[10,0,40,4,55,3,79,6,114,1,138,0],false);
  bank(40,[136,0,172,3,193,7,203,5,213,6,237,2,252,4,284,1,322,0],false);
  bank(49,[239,0,258,1,274,3,291,2,306,4,330,1,361,0],false);
  bank(47,[398,0,447,2,468,6,480,3,487,4,522,1,562,0],false);
  bank(41,[543,0,567,2,581,5,593,6,614,2,635,0],false);
  const sky={...src,data};cache.set(src,sky);
  return sky;
}

// The old panorama already contained a row of dark shopfronts. Use an
// open basin behind the actual town so those roofs don't follow the driver
// through the prairie. Knots are (x, height above the horizon) in game pixels.
export function goldHorizon(src:Spr):Spr {
  const prior=cache.get(src);
  if(prior)return prior;
  const {w,h,density:d=1}=src, data=new Uint32Array(w*h);
  const far=[0,12,16,19,29,18,36,26,58,27,64,16,84,12,91,9,119,13,137,19,149,16,165,21,
    178,14,192,15,222,10,250,18,275,14,291,20,309,18,325,10,347,8,364,4,383,5,414,16,
    432,15,450,17,456,23,482,24,485,14,516,19,535,13,564,17,601,20,617,17,640,12];
  const rim=[0,7,17,9,27,17,30,26,34,27,35,32,55,33,57,20,64,16,68,16,78,10,98,6,118,9,
    131,14,133,18,137,18,140,38,151,39,155,37,156,21,160,20,166,15,170,15,174,11,190,7,
    217,5,232,9,239,14,246,14,248,23,252,23,253,29,262,29,263,22,280,22,281,15,288,11,
    299,10,306,7,330,5,355,3,378,2,393,4,410,7,424,13,428,26,436,26,437,20,440,20,441,18,
    443,17,446,34,471,35,476,30,480,14,495,8,517,6,528,9,540,14,543,22,545,22,547,39,
    552,39,556,21,564,16,580,10,602,7,624,5,640,7];
  const foot=[0,4,23,6,49,7,68,4,80,5,110,2,131,5,158,9,172,8,200,3,224,1,242,5,252,6,
    276,4,288,5,324,2,356,1,380,1,398,2,418,6,432,5,454,9,470,8,494,4,513,2,534,5,563,4,
    577,6,590,7,605,3,631,2,640,4];
  const [pink,coral,plum,wine,lavender,shade,ember,bright,red,sand]=
    [0xdd6f72,0xf4946d,0x71405b,0x9a4754,0xb05b6a,0x4d3048,0xea7751,0xffbb75,0xc45c44,0xce7e67].map(rgb);
  function paint(knots:number[],layer:number){
    for(let i=0;i<knots.length-2;i+=2){
      const x0=knots[i]*d,x1=knots[i+2]*d;
      const slope=(knots[i+3]-knots[i+1])*d/(x1-x0);
      for(let x=x0;x<x1;x++){
        const u=(x+.5)/d,lit=u<374?slope<0:slope>0;
        const rough=Math.sin(u*.39)*.42+Math.sin(u*1.52)*.25;
        const height=Math.round(d*(knots[i+1]+rough)+(x+.5-x0)*slope);
        const ridge=Math.sin(u*.102)+.66*Math.sin(u*.48)+.22*Math.sin(u*1.88);
        for(let y=1;y<=height;y++){
          const depth=(height-y)/d,Y=y/d;
          let c=layer===0?(depth<1.2?coral:pink):layer===2?(depth<.8?wine:shade):plum;
          if(layer===1){
            const side=lit&&Math.abs(slope)>.25;
            const face=ridge+.032*Y;
            c=face>1.38?lavender:face>.21?wine:plum;
            if(side)c=depth<2.6?ember:mix(c,red,.58);
            if(Y<11+ridge)c=mix(plum,wine,.27);
            if(Y>11&&Math.abs(Y-15-.038*(u%24))<.55)c=mix(c,sand,.6);
            if(depth<.85)c=side?bright:ember;
            else if(depth<2&&height>19*d)c=red;
          }
          data[(h-y)*w+x]=c;
        }
      }
    }
  }
  paint(far,0);paint(rim,1);paint(foot,2);
  const range={...src,data};cache.set(src,range);return range;
}

// The distant roofs belong to the town only. Low groups come into view
// first beyond the railway, leaving open saddles between the buttes.
const blocks=[
  [7,15,7],[20,10,9],[31,8,6],[59,18,8],[77,12,12],[89,10,7],[104,13,5],
  [139,9,10],[147,14,7],[160,14,9],[174,16,6],[206,14,7],[221,11,11],
  [233,8,9],[242,13,6],[257,9,5],[294,10,8],[304,12,10],[317,11,5],
  [346,15,7],[366,11,5],[410,13,6],[425,15,10],[439,7,9],[446,15,7],
  [468,12,7],[479,9,8],[488,17,5],[531,15,6],[545,8,10],[554,10,9],
  [565,15,5],[588,10,6],[603,12,8],[615,9,6],[626,10,5],
];
const [rose,port,clay,copper,light]=[0x884a51,0x522d41,0x6a3641,0xc96a50,0xffb661].map(rgb);
const [ochre,earth,umber]=[0xd29b68,0xb47350,0x9c5c52].map(rgb);
export function farTown(fb:DrawSurface,offset:number,z:number){
  if(z<0)return;
  const approach=Math.min(1,Math.max(0,(z-3540)/2090));
  const scroll=Math.floor(offset*1.28);
  // On downhill runs the floor of the basin shows below the distant
  // mountains. Break it into low, sunlit terraces and strips of scrub.
  const open=Math.min(1,z/240);
  for(let i=0;i<32;i++){
    const x=((i*20-scroll+42)%640+640)%640-42;
    if(x>=fb.w)continue;
    const n=cellRand(i,3061),m=cellRand(i,3069);
    const h=HORIZON+1+Math.floor(n*4);
    fb.rectA(x,h,18+m*21,1,i%3?earth:ochre,.8*open);
    fb.rectA(x+3,h+3,7+m*14,1,i%4?ochre:umber,.6*open);
    if(i%4===0)continue;
    const y=HORIZON-1-m,base=x+Math.floor(n*9);
    fb.rectA(base-3,y+1,4+n*10,1,umber,open*.62);
    if(n>.38){
      fb.rectA(base,y,2+m*5,1.5,clay,open*.7);
      fb.rectA(base+1,y-1,2+m,1,clay,open*.58);
    }
  }
  if(!open)return;
  for(const [i,[at,w,max]] of blocks.entries()){
    const x=((at-scroll+w)%640+640)%640-w;
    if(x>=fb.w)continue;
    const distant=i%9===1||i%9===2||i%11===5;
    const k=Math.max(distant?.43*open:0,Math.min(1,1.58*approach-.58*cellRand(i,2780)));
    const h=Math.round(max*k);
    if(!h)continue;
    const y=HORIZON-h,c=mix(rose,i%3?port:clay,k);
    fb.rect(x,y,w,h,c);
    fb.rect(x+w-3,y,3,h,mix(rose,port,k*.6));
    if(h<3)continue;
    if(i%3===0){
      fb.poly([x-1,y,x+w*.41,y-h*.51,x+w+1,y],c);
      fb.rect(x+2,y-h*.42,1,h*.42,c);
    }else{
      fb.rect(x-1,y-1,w+1,1,c);
      fb.rect(x+1,y-1,w-4,.5,copper);
      if(i%5===1)fb.rect(x+w-4,y-4,2,4,c);
    }
    if(h>=5)for(let q=1;q<w-3;q+=3){
      if(cellRand(q+i,2841)>.42)fb.rect(x+q,y+2,1.5,1,i%4?copper:light);
      if(h>=9&&q%2)fb.rect(x+q,y+6,1,1,light);
    }
  }
}
