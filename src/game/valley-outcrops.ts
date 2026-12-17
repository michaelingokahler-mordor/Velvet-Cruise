import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

type Kind='fin'|'spire'|'ledge';
const heights={fin:96,spire:112,ledge:64};
const cache=new Map<string,Spr>();
const [crack,deep,dusk,plum,clay,rust,ochre,sun,glint]=[
  0x452b42,0x563448,0x694153,0x835060,0x9e5e60,0xb9715d,0xda8b63,0xf5ab70,0xffcb82,
].map(rgb);

export function outcropArt(kind:Kind,density:1|2):Spr {
  const key=kind+density, cached=cache.get(key);
  if(cached)return cached;
  const fb=new FB(160*density,heights[kind]*density);
  paint(new ScaledSurface(fb,density),kind);
  const art:Spr={w:fb.w,h:fb.h,density,data:fb.data};
  art.mip=halve(art);
  art.mip.mip=halve(art.mip);
  cache.set(key,art);
  return art;
}

// Coordinates run up from the common foot. Each cross section gives height,
// outer shadow, the crease where the sun hits the stone, and the lit edge.
function paint(f:ScaledSurface,kind:Kind):void {
  const d=f.scale,w=f.target.w, pixels=f.target.data;
  const poly=(col:Col,...p:number[])=>f.poly(p.map((v,i)=>i%2?f.h-v:v),col);
  function bluff(rows:number[][],side=plum,front=rust){
    const seed=rows[0][1];
    let lastL=rows[0][1],lastR=rows[0][3];
    for(let i=1;i<rows.length;i++){
      const [top,l0,c0,r0]=rows[i-1],[bottom,l1,c1,r1]=rows[i];
      for(let j=top*d;j>bottom*d;j--){
        const v=j/d,t=(top-v)/(top-bottom);
        const wear=Math.sin(v*1.41+seed)*.52+Math.sin(v*.71)*.4;
        const l=Math.round((l0+(l1-l0)*t+wear)*d)/d;
        const c=Math.round((c0+(c1-c0)*t+wear*.56)*d)/d;
        const r=Math.round((r0+(r1-r0)*t+wear*.63)*d)/d;
        const bed=Math.floor((v+seed)*.65)%11;
        const x1=Math.round(l*d),x2=Math.round(c*d),x3=Math.round(r*d);
        const base=(f.target.h-j)*w;
        for(let x=x1;x<x3;x++){
          const u=x/d;
          const flank=u<l+(c-l)*(.43+.09*Math.sin(v*.17+seed));
          let col=x<x2?(flank?dusk:side):front;
          if(bed===1&&u<c-2&&Math.sin(v+u*.16)>-.4)col=flank?deep:dusk;
          if(bed===2&&u>c+1&&Math.sin(v+u*.18)<.35)col=clay;
          if(u>r-1.6&&u>c)col=ochre;
          if(u<lastL-.1||u>=lastR-.1)col=u<c?clay:sun;
          if(j===rows[0][0]*d)col=u<c?ochre:glint;
          if(v<14)col=x<x2?deep:dusk;
          pixels[base+x]=col;
        }
        lastL=l;lastR=r;
      }
    }
  }

  if(kind==='fin'){
    // A tilted sandstone bed split along two parallel faults.
    bluff([[66,53,60,65],[60,50,59,68],[58,49,56,66],[42,37,48,67],
      [40,32,46,68],[23,22,39,62],[9,16,27,64]],dusk,clay);
    poly(deep,54,60,51,48,38,33,45,47);
    poly(ochre,53,66,61,66,56,64,51,61);
    bluff([[95,97,102,108],[93,92,103,109],[87,87,100,109],[85,83,98,108],
      [74,76,94,105],[71,70,91,104],[58,64,84,102],[54,59,83,100],
      [50,58,80,101],[34,42,70,100],[30,35,67,103],[8,21,51,112]]);
    poly(clay,97,93,91,80,74,60,81,76);
    poly(sun,97,95,103,95,93,91,84,84,87,89);
    poly(ochre,101,92,106,89,101,72,93,61,98,80);
    poly(dusk,100,90,98,77,93,73,93,79);
    poly(deep,86,74,77,54,75,54,62,34,65,46,73,57,79,71);
    poly(crack,96,60,88,58,84,48,80,43,86,56,87,60);
    poly(plum,104,75,101,71,94,70,100,73);
    poly(ochre,99,66,100,63,92,62);
    poly(clay,91,54,93,55,90,44,82,40,89,47);
    poly(ochre,93,39,98,40,96,35,86,30);
    poly(dusk,100,35,98,33,83,32,89,34);
    bluff([[53,108,113,119],[48,101,112,118],[40,97,109,119],[37,93,107,117],
      [19,76,99,124],[10,67,96,136]],dusk,clay);
    poly(ochre,108,53,117,53,110,51,101,47);
    poly(deep,104,46,101,37,96,35,85,23,93,35);
    poly(rust,114,45,117,38,109,32);
  }else if(kind==='spire'){
    // Two remnants of one cap rock. The taller chimney is undercut below
    // the crown, with a split that runs down into its pedestal.
    bluff([[85,108,112,115],[81,104,111,116],[80,94,106,116],[75,93,108,118],[70,92,107,116],
      [68,96,106,114],[60,97,107,114],[54,95,109,121],[33,94,109,123],
      [29,90,108,124],[21,86,110,125],[8,75,111,140]],dusk,clay);
    poly(ochre,96,81,111,81,114,79,104,78,94,79);
    poly(crack,100,77,104,72,102,61,102,71);
    poly(plum,95,70,117,71,113,68,97,67);
    poly(rust,112,65,116,54,111,48,109,54);
    poly(ochre,117,54,120,54,122,44,118,46);
    poly(plum,110,49,116,45,115,39,113,45);
    poly(dusk,99,34,123,36,117,33,102,31);
    poly(deep,98,48,103,57,101,36,95,29);
    bluff([[111,51,64,68],[109,48,65,76],[103,46,63,76],[101,45,63,78],
      [96,46,64,76],[93,49,63,71],[81,49,62,71],[76,46,61,75],[66,45,64,75],
      [64,46,63,73],[51,43,61,76],[49,39,61,78],[41,37,60,79],[37,39,60,79],
      [33,36,64,86],[23,32,64,88],[9,20,60,110]]);
    poly(ochre,50,110,66,111,75,108,72,106,59,109,47,107);
    poly(deep,46,97,75,96,70,93,50,94);
    poly(sun,66,101,77,102,76,100,64,99);
    poly(crack,55,110,60,105,58,98,57,104);
    poly(clay,53,91,56,92,55,75,52,66,51,77);
    poly(ochre,64,91,70,92,69,85,66,77,63,80);
    poly(deep,47,76,61,78,67,76,56,75);
    poly(dusk,67,72,71,64,66,58,67,45,63,52,65,62);
    poly(ochre,70,62,73,63,74,52,70,50);
    poly(plum,40,47,77,50,78,48,51,45);
    poly(deep,49,69,50,51,43,37,44,47);
    poly(dusk,46,43,54,39,51,34,45,18,42,23,48,37);
    poly(clay,61,44,69,47,62,38,64,32,59,35);
    bluff([[41,81,84,88],[39,78,86,92],[29,76,86,93],[27,74,86,94],[9,58,83,107]],dusk,clay);
  }else{
    // Receding shelves, with a long seam of softer stone eroded away.
    bluff([[63,31,53,65],[61,27,57,79],[57,26,56,80],[55,28,58,79],[46,28,57,76],
      [41,22,54,79],[38,23,57,89],[28,20,61,90],[26,18,59,94],[9,12,53,117]]);
    poly(ochre,31,63,64,63,76,61,51,60,27,61);
    poly(deep,26,56,79,58,76,54,57,54,32,53);
    poly(clay,39,52,50,53,43,48,36,42);
    poly(dusk,68,55,63,47,65,43,60,40,61,49);
    poly(ochre,67,52,74,54,73,46,65,45);
    poly(deep,22,41,71,44,63,41,36,38);
    bluff([[44,83,95,113],[42,73,98,121],[38,70,101,122],[35,72,100,119],
      [29,72,99,119],[28,61,98,124],[21,56,101,130],[18,57,98,129],[9,44,96,141]],dusk,clay);
    poly(sun,81,44,112,44,118,42,98,42,73,41);
    poly(crack,71,37,121,39,119,36,91,35,73,35);
    poly(rust,102,35,117,36,116,30,108,32);
    poly(deep,79,40,85,37,81,31,87,25,78,29,81,36);
    poly(ochre,66,28,99,30,123,28,99,27);
    poly(deep,59,22,130,23,126,20,74,19);
    bluff([[30,33,45,51],[28,27,47,61],[22,25,48,62],[20,27,49,59],[10,18,49,70]],plum,clay);
  }

  // Connected talus fan. Chips sit within the fan and thin out at its toe.
  if(kind==='fin'){
    poly(deep,2,5,39,17,95,17,136,12,151,7,109,4,91,0,67,0,43,4,24,3);
    poly(dusk,6,6,46,18,57,22,72,15,99,17,129,13,148,7,104,5,73,2,43,6);
    poly(plum,13,7,37,15,51,16,39,11,24,7);
    poly(clay,90,7,105,17,119,14,145,7,113,9);
  }else if(kind==='spire'){
    poly(deep,8,10,53,17,132,14,157,6,121,5,92,0,69,0,60,4,34,4);
    poly(dusk,13,10,38,20,65,14,112,19,151,7,118,6,80,2,41,7);
    poly(plum,19,11,45,20,51,22,46,14,40,9);
    poly(clay,78,6,106,15,121,16,137,10,111,11);
  }else{
    poly(deep,2,9,38,14,117,16,156,4,141,3,118,4,99,0,76,0,49,4,28,5);
    poly(dusk,7,9,39,15,83,13,118,17,149,5,116,6,94,2,45,7);
    poly(plum,44,7,58,14,92,17,114,10,77,9);
    poly(clay,106,10,118,15,136,9,146,6,122,8);
  }
  function chunk(x:number,y:number,n:number){
    poly(deep,x-n,y,x-n*.54,y+n*.76,x+n*.36,y+n,x+n,y+n*.16,x+n*.4,y-1);
    poly(plum,x-n,y,x-n*.54,y+n*.76,x+n*.36,y+n,x,y+n*.28);
    poly(rust,x,y+n*.28,x+n*.36,y+n,x+n,y+n*.16,x+n*.5,y);
    poly(ochre,x-n*.54,y+n*.76,x+n*.36,y+n,x+n*.6,y+n*.72,x,y+n*.64);
  }
  const debris=kind==='fin'
    ?[[12,6,3],[22,8,4],[33,10,7],[49,13,6],[59,10,11],[74,8,5],[89,9,7],
      [106,11,5],[120,8,8],[137,7,4],[52,5,3],[83,4,3],[109,5,3]]
    :kind==='spire'
      ?[[16,10,3],[34,11,10],[45,10,7],[29,7,3],[55,7,5],[73,6,4],[83,9,6],
        [95,10,5],[111,10,11],[121,7,6],[132,9,4],[146,7,3],[94,4,3]]
      :[[16,9,5],[29,9,6],[35,8,3],[61,9,6],[76,12,4],[85,9,8],[89,4,3],
        [104,7,5],[125,9,5],[135,7,6],[145,5,3]];
  for(const [x,y,n] of debris)chunk(x,y,n);
  for(let i=0;i<34;i++){
    const x=17+(i*47+f.h)%127, y=5+(i*19%7);
    if(pixels[(f.h-y)*d*w+x*d])f.rect(x,f.h-y,1+i%3,1,[dusk,clay,rust,deep][i%4]);
  }
}
