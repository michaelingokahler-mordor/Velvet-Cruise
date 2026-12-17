import { mix, rgb, type Spr } from '../core/fb';

const skies=new WeakMap<Spr,Spr>();
const ranges=new WeakMap<Spr,Spr>();

// Trace the skyline at native pixel centres. The knots are in the original
// 640-wide panorama, so a narrow ledge can still have a slope in Plus.
function trace(d:number,points:number[],paint:(x:number,y:number,slope:number)=>void):void {
  for(let i=0;i<points.length-2;i+=2){
    const x0=points[i]*d,y0=points[i+1]*d,x1=points[i+2]*d;
    const slope=(points[i+3]*d-y0)/(x1-x0);
    for(let x=x0;x<x1;x++)paint(x,Math.round(y0+(x+.5-x0)*slope),slope);
  }
}

export function valleySky(src:Spr):Spr {
  const cached=skies.get(src);
  if(cached)return cached;
  const {w,h,density:d=1}=src, data=src.data.slice();

  // Change only the two adjoining palette colours at each transition.
  // The wisps and the entire halo below stay at their original positions.
  for(const row of [7,21,35,47]){
    // Sample at the clear left margin, away from the original cloud streaks.
    const a=src.data[(row-3)*d*w], b=src.data[(row+3)*d*w];
    for(let x=d;x<w-d;x++){
      const u=2*Math.PI*x/w;
      const shift=Math.round(d*(1.4*Math.sin(3*u+.2*row)+.74*Math.sin(7*u+row))*Math.min(1,x/(d*18),(w-x)/(d*18)));
      const edge=row*d+shift;
      const soft=Math.sin(u*6+row)+Math.cos(u*11+row*.43)>.08;
      for(let y=(row-3)*d;y<(row+3)*d;y++){
        const i=y*w+x;
        if(data[i]!==a&&data[i]!==b)continue;
        const stagger=soft&&((x+y)&1)===0?1:0;
        data[i]=y<edge-stagger?a:b;
      }
    }
  }

  // Broken, wind-sheared cloud banks. Only the lowest edge catches
  // direct light. The higher, thinner strands stay a cooler violet.
  function bank(base:number,shape:number[],shade:number,rose:number,rim:number):void {
    const dark=rgb(shade),light=rgb(rose),sun=rgb(rim);
    trace(d,shape,(x,top)=>{
      const u=x/d;
      const bottom=Math.round(d*(base+.56*Math.sin(u*.13)+.29*Math.sin(u*.38)));
      const lightLine=bottom-Math.round(d*(1.75+.55*Math.sin(u*.25)+.6*Math.cos(u*.52)));
      for(let y=top;y<bottom;y++){
        const i=y*w+x;
        const gleam=y===bottom-1&&Math.cos(.25*u)>.08;
        const col=gleam?sun:y>=lightLine?light:dark;
        data[i]=mix(data[i],col,bottom-top===1?.47:.79);
      }
    });
  }
  bank(30,[36,30,58,28,64,26,75,26,80,23,87,23,91,25,97,25,101,28,120,30],
    0x692161,0xb33677,0xf36077);
  bank(37,[144,37,159,36,169,34,180,34,184,30,192,30,195,29,204,29,208,32,
    218,32,222,35,240,35,252,37],0x812564,0xd54774,0xff9967);
  bank(43,[197,43,207,41,227,41,233,42,247,43],0xa63271,0xd94774,0xff9267);
  bank(19,[284,19,295,18,305,15,312,15,315,14,324,15,330,17,354,19],
    0x4c1b59,0x84276d,0xc54986);
  bank(45,[369,45,387,43,393,41,406,41,409,38,415,38,418,37,427,37,430,39,
    437,39,440,41,457,42,461,44,476,45],0x972768,0xeb5069,0xffb360);
  bank(27,[471,27,482,26,488,24,503,24,515,20,526,20,532,23,535,23,
    540,25,558,27],0x642065,0xa32c73,0xeb537c);
  bank(42,[553,42,565,40,570,38,576,38,583,40,602,42],0x972c70,0xce4278,0xf37869);

  const sky={w,h,density:d,data};
  skies.set(src,sky);
  return sky;
}

export function valleyHorizon(src:Spr):Spr {
  const cached=ranges.get(src);
  if(cached)return cached;
  const {w,h,density:d=1}=src, data=src.data.slice();
  const haze=rgb(0xf78964), face=rgb(0xc86780), shade=rgb(0xa65278), crest=rgb(0xf09974);

  // The new range sits entirely behind the painted one. Let the passes
  // descend on either side of the salt flats, leaving the central gap open.
  function ridge(points:number[]):void {
    trace(d,points,(x,top,slope)=>{
      const u=x/d, sunny=(u<375?slope:-slope)>.08;
      const ledge=Math.abs(slope)<.01;
      const rough=ledge?0:.46*Math.sin(u*1.17)+.25*Math.cos(u*2.08);
      top+=Math.round(d*(2+rough));
      const depth=Math.round(d*(3.25+1.6*Math.sin(.36*u)+.7*Math.sin(.89*u)));
      for(let y=top;y<h;y++){
        const i=y*w+x;
        if(src.data[i]>>>24)break;
        const light=sunny||ledge;
        const col=y===top&&light?crest:y-top<depth&&!sunny?shade:face;
        data[i]=mix(col,haze,Math.min(.78,Math.max(0,Math.floor((y/d-20)/3)*.10)));
      }
    });
  }
  ridge([42,29,60,21,65,21,69,18,76,19,88,26,94,27,99,25,101,22,103,22,
    104,17,116,17,117,21,121,22,124,27,132,29,137,28,143,25,150,26,158,22,
    167,21,172,18,176,19,182,17,193,23,201,23,210,29,227,33]);
  ridge([280,34,296,22,301,19,309,20,323,29,330,30,339,35,345,37,356,50]);
  ridge([392,51,400,40,408,37,416,30,424,29,434,22,441,21,450,17,455,19,
    459,19,466,23,480,28,493,29,506,23,512,23,517,20,524,20,526,16,
    533,16,534,19,539,20,546,25,553,26,559,23,568,24,580,19,589,21,605,30]);

  const horizon={w,h,density:d,data};
  ranges.set(src,horizon);
  return horizon;
}
