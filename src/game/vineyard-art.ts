import { FB, halve, mix, mul, rgb, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import type { SpriteBank } from '../core/assets';
import type { SprInst } from './track';
import type { Verge, VineyardSection } from './vineyard';
import { vineyardBuilding, type BuildingKind } from './vineyard-buildings';
import { harvestTractor, turningMill } from './vineyard-landmarks';
import { cellRand } from './terrain';

const variants=new WeakMap<Spr,Map<string,Spr>>();
function cached(base:Spr,key:string,draw:()=>Spr):Spr {
  let group=variants.get(base);
  if(!group)variants.set(base,group=new Map());
  let spr=group.get(key);
  if(!spr) {spr=draw();group.set(key,spr);}
  return spr;
}

function finish(fb:FB,density:1|2):Spr {
  const sprite:Spr={w:fb.w,h:fb.h,data:fb.data,density};
  sprite.mip=halve(sprite);
  sprite.mip.mip=halve(sprite.mip);
  return sprite;
}

// Vary just the edges between the sunset colours. Keep the low disc, its
// reflected glow and the fine cloud streaks registered on the panorama.
export function vineyardSky(src:Spr):Spr {
  return cached(src,'sunset',()=>{
    const {w,h,density=1}=src, data=src.data.slice();
    for(let x=0;x<w;x++){
      const u=x*2*Math.PI/w;
      for(const row of [7,20,31,42,54,64,71]) {
        if(row>=40&&Math.abs(x/w-.598)<.17)continue;
        const center=row*density;
        const d=Math.round(density*(1.15*Math.sin(u*3+row)+.5*Math.cos(u*7-row)));
        const solid=Math.cos(5*u+row)+Math.sin(9*u+row*.2)>.12;
        const top=src.data[(center-3*density)*w+x],bottom=src.data[(center+3*density)*w+x];
        for(let y=center-3*density;y<center+3*density;y++) {
          const index=y*w+x;
          const source=src.data[index];
          // Only the two neighbouring palette colours form the dither.
          if(source!==top&&source!==bottom)continue;
          const sample=src.data[(y-d)*w+x];
          if(solid||y-d<center-2*density||y-d>=center+2*density)
            data[index]=y<center+d?top:bottom;
          else if(sample===top||sample===bottom)data[index]=sample;
        }
      }
    }
    return {w,h,density,data};
  });
}

const stone=[0x8e754e,0xb49a6c,0x897353,0x756049,0xae895f,0xd4ad79].map(rgb);
const grass=[0x4b5e32,0x798339,0x979944,0xc0ad4a,0xd7b958].map(rgb);
const soil=rgb(0x51412e),beam=rgb(0x78442b),sun=rgb(0xdfad66);

// 142 logical pixels at the original 1.9 scale span one road half-width.
// The two end stones and the posts actually reach the ends of the footprint.
function border(src:Spr,kind:Verge,variant:number):Spr {
  return cached(src,kind+variant,()=>{
    const d=src.density??1,w=142,h=kind==='vine'?40:kind==='gate'?29:18;
    const fb=new FB(w*d,h*d),pen=new ScaledSurface(fb,d);
    const rand=(n:number)=>cellRand(n,2390+variant*7);
    const stonework=kind==='stone'||kind==='gate';
    const dry=kind==='straw';
    const height=stonework?7+variant*2:kind==='vine'?4:3;
    if(stonework)pen.rect(0,h-height,w,height,soil);
    if(stonework) {
      for(let y=h-5,r=0;y>h-height-5;y-=4,r++){
        for(let x=-r*5;x<w;) {
          const t=rand(7*x+y),len=6+Math.floor(t*13);
          pen.rect(x,y,len-1,3,stone[Math.floor(rand(y-x)*5)]);
          pen.rect(x+1,y,len-3,1,stone[t>.5?5:1]);
          x+=len;
        }
      }
    }
    // Broad clumps overlap across segments. Occasional seed heads and poppies
    // are confined to the open meadows, below the driver's sight line.
    for(let j=0;j<(stonework?9:43);j++) {
      const x=Math.floor(rand(j)*w),r=2+Math.floor(rand(360+j)*6);
      const y=h-2-Math.floor(rand(75+j)*(dry?7:5));
      pen.poly([x-r,h-1,x-r+2,y+2,x+1,y,x+r,y+2,x+r+1,h],grass[0]);
      pen.poly([x-r,y+2,x,y-1,x+r,y+1,x+r-1,y+3,x,y+2],grass[dry?2:1]);
      pen.rect(x,y-1,Math.ceil(r*.7),1,grass[dry?3:2]);
      if(j%3===0) {
        pen.rect(x,y-4,1,4,grass[1]);
        pen.rect(x,y-5,2,2,dry&&j%2?rgb(0xc14f32):grass[4]);
      }
    }
    if(!stonework)for(const x of [0,w-18]){
      const top=h-9-variant*2;
      pen.poly([x,h-1,x,top+5,x+3+variant,top,x+12,top+1,x+18,h-2,x+15,h],soil);
      pen.poly([x,h-2,x+2,top+4,x+8,top+2,x+14,h-3],stone[2]);
      pen.poly([x+1,top+5,x+4,top,x+11,top+1,x+8,top+4],stone[4]);
      pen.rect(x+4,top,5,1,stone[5]);
      pen.rect(x+10,h-4,9,3,grass[1]);
      pen.rect(x+12,h-5,4,2,grass[2]);
      pen.rect(x,h-2,3,2,soil);
      if(variant!==1){
        pen.poly([x+1,h-1,x,h-7,x+5,h-5,x+5,h-11,x+10,h-6,x+16,h-8,x+13,h-1],grass[1]);
        pen.rect(x+2,h-7,4,2,grass[2]);
        pen.rect(x+8,h-8,3,2,grass[3]);
      }
    }
    if(kind==='gate'||kind==='vine') {
      const gate=kind==='gate',top=gate?7:4+variant;
      for(const y of [top+5,top+13]) {
        pen.rect(0,y,w,gate?4:1,soil);
        if(gate)pen.rect(0,y,w,2,sun);
      }
      if(gate)for(const x of [0,70]) {
        pen.poly([x,top+4,x+66,h-8,x+66,h-5,x,top+7],beam);
        pen.poly([x,top+4,x+66,h-8,x+66,h-7,x,top+5],sun);
      }
      for(const x of [0,68,137]){
        pen.rect(x,top,5,h-top,soil);
        pen.rect(x+1,top,3,h-top-3,beam);
        pen.rect(x+3,top,1,h-top-5,sun);
        pen.rect(x,top,4,2,sun);
      }
    }
    if(kind==='vine') {
      for(const dx of [3,56]){
        const dy=h*d-src.h-2*d-(dx===3?0:variant*d);
        for(let y=0;y<src.h;y++)for(let x=0;x<src.w;x++){
          const px=dx*d+(variant===1?src.w-1-x:x);
          const c=src.data[y*src.w+x];if(!(c>>>24))continue;
          fb.data[(dy+y)*fb.w+px]=variant===0?c:variant===1?mul(c,1.22,1.02,.76):mul(c,.9,.95,1.12);
        }
      }
    }
    return finish(fb,d);
  });
}

function olive(src:Spr,variant:number):Spr {
  if(!variant)return src;
  return cached(src,'olive'+variant,()=>{
    const d=src.density??1,fb=new FB(src.w,src.h);
    const pen=new ScaledSurface(fb,d);
    const trunk=rgb(0x4a3830),bark=rgb(0x896347);
    const left=variant===1;
    const fork=left?30:44;
    pen.poly([27,69,34,61,fork,47,fork-9,38,fork+4,43,51,34,42,50,40,59,46,68],trunk);
    pen.poly([31,68,37,60,fork+2,46,fork+5,46,39,58,40,66],bark);
    pen.poly([36,66,39,57,38,64,45,68],sun);
    for(let y=0;y<src.h;y++)for(let x=0;x<src.w;x++) {
      const c=src.data[y*src.w+x];if(!(c>>>24))continue;
      if(y>53*d&&x>27*d&&x<46*d)continue;
      const col=left?mul(c,1.06,1.03,.82):mix(c,rgb(0x779076),.21);
      const y2=Math.floor(y*(left?.97:.87))+(left?0:4*d);
      fb.data[y2*src.w+x]=col;
    }
    return finish(fb,d);
  });
}

// Assign one use to each existing estate frontage. The road side and the
// service yard have complementary silhouettes even around the last hairpin.
function building(z:number,p:SprInst):BuildingKind {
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

export function vineyardSprite(p:SprInst,v:VineyardSection,bank:SpriteBank,time:number,density:1|2):Spr|undefined {
  const z=v.z,right=p.x>0,x=Math.abs(p.x),name=p.name;
  const seed=right?2390:2385;
  const choice=cellRand(z,seed),variant=Math.floor(3*choice);
  const base=bank.get(name);
  if(name==='vineyard_tractor')return harvestTractor(density);
  if(!base)return;
  if(name==='winery'){
    const kind=building(z,p);
    // Keep a gate at the entrance to a holding. More frontages in the same
    // cluster are continuation walls, without a second pair of gateposts.
    if(kind==='wall'&&(right&&z>5600||choice<.69)) {
      const vines=bank.get('vines');
      if(vines)return border(vines,'stone',variant);
    }
    return vineyardBuilding(kind,density);
  }
  if(name==='vines'){
    if(!p.hit)return base;
    let kind=v.verge;
    if(x>2.1)kind=kind==='vine'&&x<2.6?'vine':'bank';
    return border(base,kind,x<2.1?variant:(variant+1)%3);
  }
  // Low stonework and scrub clear the view to the mill, yard, and tractor.
  const view=right&&(z>3050&&z<3132||z>4380&&z<=4472)||!right&&(z>3210&&z<3315||z>6550&&z<6635);
  if(name==='windmill'&&right&&z>3110&&z<3150)return turningMill(base,time);
  if(p.hit&&view&&['olive','cypress_tall','windmill','barrels','haybale'].includes(name))
    return bank.get(choice<.5?'bush_f':'bush_c');
  if(name==='windmill'){
    const tree=bank.get('olive');
    return choice<.5&&tree?olive(tree,variant):bank.get('point_rock_c');
  }
  if(name==='olive')return olive(base,variant);
  if(p.hit&&name==='cypress_tall'&&(z<1700&&choice<.74||z>6900||choice<.24))return bank.get('bush_e');
  if(p.hit&&(name==='barrels'||name==='haybale')) {
    if(name==='barrels'&&!right&&(z>3315&&z<3345||z>5700&&z<6065||z>6660&&z<6810))return base;
    if(name==='haybale'&&z<1550&&choice<.4)return base;
    return bank.get(choice<.28?'rock_b':choice<.7?'bush_c':'bush_f');
  }
  return base;
}

// The old vine slots are much wider than an individual boulder. Fit the
// natural-size object into a bank of gravel or snow, instead of magnifying
// one rock to fill the whole slot. Vary both the profile and the setback.
export function vineyardExit(src:Spr,art:string,z:number):Spr {
  const pick=Math.floor(cellRand(z,2450)*7);
  return cached(src,'exit'+pick,()=>{
    const d=src.density??1,w=142,h=56;
    const fb=new FB(w*d,h*d),pen=new ScaledSurface(fb,d);
    const snow=art.startsWith('snow_'),wood=art==='log'||art==='snow_log';
    const low=art==='snow_lip'||art==='snow_drift';
    const foot=rgb(snow?0x9ca6c1:0x5d5a41),cap=rgb(snow?0xe8ecf3:0xa99d74);
    const crest=8+pick%4*2;
    pen.poly([0,h,0,h-4,17,h-7,34,h-crest,65,h-5,109,h-crest,141,h-7,142,h],foot);
    pen.poly([0,h-3,13,h-7,31,h-crest,68,h-6,106,h-crest,142,h-7,137,h-4,87,h-6,46,h-5],cap);
    for(let i=0;i<16;i++){
      const x=Math.floor(cellRand(i,2451+pick)*w);
      pen.rect(x,h-4-i%4,2+i%6,2,i%3===0?foot:cap);
    }
    const size=wood?1.12:low?.68+pick*.1:.53+pick*.081;
    const center=wood?74:28+((pick*47)%84);
    fb.blit(src,center*d,(h-3)*d,size,{flip:pick%2===0});
    return finish(fb,d);
  });
}
