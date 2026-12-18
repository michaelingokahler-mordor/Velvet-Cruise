import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import type { Formation } from './desert';
import { cellRand } from './terrain';

const cache=new Map<string,Spr>();
const [deep,plum,mauve,red,rust,brick,ochre,sun,glow]=[
  0x512d45,0x743747,0x99494c,0xaf5041,0xc45c3d,0xda7248,0xf38f50,0xffb765,0xffdd8b
].map(rgb);
const stone=[deep,plum,mauve,red,rust,brick,ochre,sun,glow];

// Individual columns share the sedimentary strata but differ in their
// cap thickness, eroded joints, fluting and the slope of their debris fan.
// Rows are [height above the talus, west edge, sun break, east edge].
export function desertMesa(kind:Formation,d:1|2):Spr {
  const key=kind+d,existing=cache.get(key);
  if(existing)return existing;
  const fb=new FB(208*d,144*d);
  const ledge=(h:number,l:number,r:number,c:Col)=>fb.hline(fb.h-h,Math.round(l*d),Math.round(r*d),c);
  function face(rows:number[][],shade=0) {
    const [cap,left]=rows[0],seed=left*17;
    for(let i=1;i<rows.length;i++){
      const [a,x,m,y]=rows[i-1],[b,u,v,w]=rows[i];
      for(let j=a*d;j>b*d;j--){
        const h=j/d,t=(a-h)/(a-b);
        const ridge=Math.sin(h*1.07+left)*.51+Math.sin(h*.46)*.84;
        const L=x+(u-x)*t+ridge,M=m+(v-m)*t+ridge*.68,R=y+(w-y)*t-ridge*.76;
        const run=R-L,layer=(h+1)%29;
        const edge=h>=cap-1?2:h>=cap-4?1:h>=cap-6?-1:layer<1.6?-1:layer<4||layer>23?1:0;
        const tone=(v:number)=>stone[Math.min(8,Math.max(0,v+edge+shade))];
        ledge(j,L,R,tone(2));
        ledge(j,M,R,tone(5));
        ledge(j,R-M>4?R-2.25:M,R,tone(7));
        const count=Math.floor(run/7);
        // Long, narrow flutes with a few bright steps at the broken ends.
        for(let n=0;n<count;n++){
          const r=cellRand(n,seed);
          if(h>cap-5-r*15||h<8+cellRand(n,seed+1)*31)continue;
          const root=L+3+7*n+(cap-h)*.015+Math.floor(h/13)*.24;
          const lit=root>M;
          ledge(j,root,Math.min(R,root+1+r*2),tone(lit?4:1));
          if(r>.36)ledge(j,root+1.5,Math.min(R,root+2.7),tone(lit?6:3));
        }
        if(h>cap-1.6)ledge(j,L+1,R,glow);
      }
    }
  }
  const poly=(c:Col,...p:number[])=>fb.poly(p.map((q,i)=>(i%2?144-q:q)*d),c);
  if(kind==='terrace'){
    face([[77,98,133,156],[73,96,134,157],[69,99,136,155],[32,91,129,161],[26,77,121,172],[7,49,114,201]],-1);
    face([[87,42,87,117],[83,41,88,119],[78,43,89,116],[69,44,92,115],[65,42,89,118],[32,39,86,120],[27,32,93,131],[12,17,107,148],[5,4,91,178]]);
    face([[56,54,67,81],[52,56,68,80],[28,53,64,82],[25,44,61,89],[8,14,59,101]],-1);
    face([[44,135,150,155],[40,136,149,154],[27,134,148,158],[4,110,145,190]]);
  } else if(kind==='needle'){
    face([[95,71,79,85],[92,73,81,84],[58,69,77,89],[49,63,76,99],[22,40,67,122],[9,9,62,149]],-1);
    face([[139,103,114,120],[130,102,115,121],[118,104,116,119],[114,97,111,125],[102,99,111,124],[99,96,111,128],[52,91,115,131],[48,85,110,136],[38,83,108,140],[10,36,101,191]]);
    face([[70,87,97,107],[41,84,95,108],[34,75,92,116],[12,46,87,144]],-1);
    face([[60,145,150,154],[55,143,150,157],[28,141,148,159],[10,123,146,182]]);
  } else if(kind==='twins'){
    face([[121,42,53,66],[118,39,52,68],[114,42,52,65],[85,40,53,67],[80,35,53,74],[46,32,54,78],[42,27,51,83],[38,28,51,85],[12,6,47,114]],-1);
    face([[101,112,140,159],[96,110,139,161],[93,113,139,159],[61,109,138,162],[55,101,139,165],[38,96,134,169],[34,92,133,174],[14,70,128,193],[6,42,129,204]]);
    face([[80,126,133,143],[54,126,132,142],[49,122,130,148],[35,120,128,149],[8,84,127,184]],-1);
    face([[67,70,80,85],[50,68,80,87],[37,62,78,91],[13,30,70,126]]);
  } else {
    // Bridge only the roofs. Transparent sky and the far mesas remain
    // visible through the window all the way down to the scree.
    poly(plum,31,76,52,97,93,110,149,101,170,70,147,51,128,72,115,78,90,81,78,77,62,59);
    poly(rust,43,88,75,106,108,113,148,103,160,79,127,86,104,92,86,90,69,80,49,63);
    poly(ochre,53,97,77,108,109,115,143,105,154,95,117,102,96,103,76,99,61,88);
    poly(sun,71,104,105,116,131,110,145,103,113,111,93,110);
    poly(brick,65,84,83,91,104,93,123,90,94,88,80,88);
    face([[101,46,54,69],[91,35,51,72],[81,33,48,74],[73,32,49,68],[62,29,53,64],[49,28,50,59],[29,25,48,61],[10,7,46,79]]);
    face([[104,134,147,153],[98,131,147,163],[89,125,144,167],[83,123,142,171],[65,135,147,173],[47,143,148,174],[27,140,151,179],[11,129,153,197]]);
    face([[46,155,167,175],[29,156,165,182],[10,132,166,200]],-1);
    poly(sun,57,79,77,88,65,74,57,58);
  }
  poly(plum,0,4,33,17,59,14,87,7,146,13,181,16,207,4,178,2,43,1);
  poly(red,1,6,29,18,51,15,99,7,162,20,206,5,129,4,65,3);
  poly(brick,22,6,52,14,82,6,121,8,157,18,192,6,86,4);
  for(let i=0;i<42;i++){
    const x=6+cellRand(i,819)*191,h=4+cellRand(i,823)*7,w=1+cellRand(i,825)*3;
    poly(i%2?mauve:rust,x-w,h,x,h+w,x+w,h+.4,x+w+3,h-1);
    poly(i%3?ochre:sun,x,h+w,x+w,h+1,x+1,h);
  }
  const art:Spr={w:fb.w,h:fb.h,density:d,data:fb.data};
  art.mip=halve(art);
  art.mip.mip=halve(art.mip);
  cache.set(key,art);
  return art;
}
