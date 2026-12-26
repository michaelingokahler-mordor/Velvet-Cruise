import { rgb, type Col } from '../core/fb';
import { cellRand } from './terrain';
import { fitRoadsideBase } from './roadside-contact';
import type { Seg } from './track';

// All coordinates are in road half-widths, measured left of the centre.
// Paving is visual. Fences and buildings are obstacles on the track.
export interface VergeBand {
  inner:number; outer:number; farInner:number; farOuter:number; color:Col;
}
export interface CoastVerge {
  facade?:string;
  bands?:VergeBand[];
}

const villas=['cove_villa_tower_lit','house_lit','cove_villa_loggia_lit'];
const bars=['shack_veranda','shack_lagoon','shack'];
const court=rgb(0x51485e), sand=rgb(0xe9c389), edge=rgb(0xba885c);
const boards=[0xba7549,0xe6a062,0xf5bd74].map(rgb);
const spill=[0x655260,0x855e59,0xae7858].map(rgb);

/** Group nearby road houses around one entrance. Generate the paving once,
 * including its end points on each adjoining slice, so curves cannot detach it. */
export function* dressVerge(segs:Seg[],first:number,end:number):Generator<void> {
  const night=segs[first].theme===4;
  const verge=(i:number):CoastVerge=>segs[i].landscape!.verge??={};
  const strip=(i:number,a:number,b:number,c:number,d:number,color:Col)=>{
    (verge(i).bands??=[]).push({inner:a,outer:b,farInner:c,farOuter:d,color});
  };
  let last=-100, previousX=0, group=0, house=0;
  for(let i=first+16;i<end-8;i++) {
    if((i-first)%192===0)yield;
    const s=segs[i];
    const p=s.sprites.find(v=>v.hit>0&&v.x<0&&v.y===0&&
      (night?v.name==='house_lit':v.name==='shack'||v.name==='house'));
    if(!p)continue;
    let clear=true;
    for(let j=i-15;j<=i+6;j++)if(segs[j].fork>=0||segs[j].gate||segs[j].tunnel){clear=false;break;}
    if(!clear){last=-100;continue;}
    // Even a long gap within a cluster can contain a gate between the two
    // individual clearances. Never extend the court through that gap.
    if(i-last<=28)for(let j=last+6;j<i-15;j++)
      if(segs[j].fork>=0||segs[j].gate||segs[j].tunnel){last=-100;break;}
    const start=i-last>28, x=-p.x;
    if(start)group++;
    const quiet=night && (group%5===3 || (!start&&i-last<8));
    const bar=p.name==='shack';
    const name=night?(quiet?'house':villas[house%3]):bar?bars[group%3]:p.name;
    verge(i).facade=name;
    fitRoadsideBase(p,name);
    house++;
    // Overlap the last apron. Insert paving under previous lamps and paths.
    const from=start?i-10:last;
    const centerAt=(j:number)=>start?x:previousX+(x-previousX)*Math.min(1,(j-last)/(i-last));
    const margin=(j:number)=>Math.max(0,Math.min(1,start?(j-from)/5:1,(i+5-j)/3));
    const inner=(j:number)=>centerAt(j)-(.78+.12*cellRand(j,610))*margin(j);
    const outer=(j:number)=>centerAt(j)+.6*margin(j);
    for(let j=from;j<i+5;j++) {
      (verge(j).bands??=[]).unshift({inner:inner(j),outer:outer(j),
        farInner:inner(j+1),farOuter:outer(j+1),color:night?court:edge});
    }
    if(start&&!night) {
      // A sand fan widens at the shoulder. On the beach bars a short wooden
      // ramp runs up its centre and ends at the plinth.
      const center=(j:number)=>1.15+(x-1.15)*(j-i+14)/14;
      for(let j=i-14;j<i;j++) {
        const a=center(j),b=center(j+1);
        const width=.34+(i-j)*.006;
        strip(j,Math.max(1.14,a-width),a+width,Math.max(1.14,b-width+.006),b+width-.006,sand);
        if(bar&&j>=i-10) {
          strip(j,a-.23,a+.23,b-.23,b+.23,boards[0]);
          strip(j,a-.20,a+.20,b-.20,b+.20,boards[1+(j&1)]);
        }
      }
      if (bar || group % 2 === 0) {
        const fence = { name: 'beach_rail', x: -(center(i-4) + .55), scale: 2.1, hit: 0, y: 0, flip: false };
        fitRoadsideBase(fence);
        const segment = segs[i-4];
        segment.sprites = [...segment.sprites, fence];
      }
    }
    if(night&&!quiet) {
      // The window side and porch light fall off into one another on the
      // shared court. The innermost step never reaches the traffic lanes.
      const door=x-(name===villas[0] ? .24 : name===villas[2] ? .10 : 0);
      for(let k=0;k<spill.length;k++) {
        const radius=9-2*k;
        const width=(j:number)=>(.73-.18*k)*Math.sqrt(Math.max(0,1-((j-i+3)/radius)**2));
        for(let j=i-3-radius;j<i-3+radius;j++) {
          const a=width(j),b=width(j+1);
          if(a||b)strip(j,door-a,door+a,door-b,door+b,spill[k]);
        }
      }
    }
    previousX=x;
    last=i;
  }
}
