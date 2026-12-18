import { FB, rgb, halve, type Spr, type Col } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { cellRand } from './terrain';
import type { LakeSite } from './crystal-lake';
import type { Seg } from './track';
import type { LakeWater } from './lake-water';

type Island=Extract<LakeSite,'islet'|'shoal'|'haven'>;
const cache=new Map<string,Spr>();
const [deep,blue,purple,stone,lilac,frost,pine,teal,mint]=[
  0x0d152b,0x182444,0x33395b,0x555f7d,0x9295b9,0xc0cce2,0x102e39,0x18505a,0x45949a
].map(rgb);

function art(kind:Island,density:1|2) {
  const key=kind+density,old=cache.get(key);
  if(old)return old;
  const fb=new FB(192*density,96*density),f=new ScaledSurface(fb,density);
  const poly=(c:Col,...p:number[])=>f.poly(p,c);
  function boulder(x:number,y:number,w:number,h:number){
    poly(deep,x-w,y,x-w*.62,y-h*.85,x+w*.17,y-h,x+w*.77,y-h*.74,x+w,y);
    poly(stone,x-w*.85,y-1,x-w*.52,y-h*.78,x+w*.23,y-h*.92,x+w*.45,y-h*.71,x-w*.14,y-h*.36);
    poly(lilac,x-w*.51,y-h*.83,x+w*.2,y-h*.94,x+.41*w,y-h*.77,x-.62*w,y-h*.67);
    poly(purple,x+.52*w,y-h*.62,x+.72*w,y-h*.67,x+.94*w,y-1,x+.18*w,y-1);
  }
  function tree(x:number,y:number,h:number,lean:number,lit:boolean){
    const c=lit?pine:blue;
    poly(deep,x-1,y,x+lean,y-h,x+2,y);
    for(let i=0;i<8;i++){
      const u=i/9;
      const a=y-h+u*h*.78,b=a+h*.23;
      const w=(.042+u*.161)*h;
      const j=x+lean*(1-u),l=j-w,r=j+w*(.86+.25*cellRand(i,x));
      poly(c,j,a,r,b-2,j+w*.35,b-4,j+w*.59,b,j,b-3,l,b+1,j-w*.65,b-3,l-1,b-4);
      poly(deep,j+.3,a+2,r,b-2,j+w*.25,b-4,j,b-6);
      if(!lit)continue;
      poly(teal,j,a,l-2,b-5,l+w*.46,b-6,l+1,b-3,j,b-h*.12);
      if(i%3!==1)poly(mint,j,a+2,l-1,b-5,l+w*.35,b-6);
    }
  }
  poly(blue,1,95,20,89,50,82,72,81,78,78,118,76,151,84,190,95);
  if(kind==='shoal'){
    boulder(78,93,37,29);boulder(130,92,32,14);
    tree(105,80,40,9,true);tree(118,81,26,3,true);
    boulder(52,94,23,17);boulder(111,94,17,11);
  }else if(kind==='islet'){
    for(const [x,h] of [[43,26],[63,56],[88,65],[128,39],[146,51],[157,18]])tree(x,86,h,-3,false);
    tree(100,82,79,6,true);tree(76,84,45,2,true);
    tree(122,83,56,-3,true);tree(36,89,32,3,true);
    boulder(114,95,51,19);boulder(58,94,20,12);
  }else{
    for(const [x,h] of [[39,22],[53,44],[71,66],[85,36],[126,47],[149,53]])tree(x,85,h,-4,false);
    tree(65,85,68,1,true);tree(40,90,33,3,true);tree(142,84,42,-7,true);
    // A distant timber refuge on the high side of the inlet.
    const windows=(rgb(0xffcf73)&0xfeffffff)>>>0;
    f.rect(77,61,51,22,deep);
    poly(blue,71,63,86,44,124,44,137,63);
    poly(stone,71,62,86,43,122,43,107,62);
    poly(lilac,71,62,84,43,122,43,112,45,85,46);
    poly(deep,99,63,112,47,126,63);
    f.rect(110,55,5,6,windows);f.rect(79,35,4,15,deep);
    for(const x of [81,90,101,110,120]) {
      f.rect(x,67,5,7,windows);f.rect(x+2,67,1,7,purple);
    }
    f.rect(75,77,57,2,stone);
    boulder(72,94,27,11);boulder(155,94,18,8);
  }
  for(let i=0;i<24;i++){
    const x=10+cellRand(i,733)*172;
    boulder(x,95,3+cellRand(i,732)*7,3+cellRand(i,734)*6);
  }
  for(let i=0;i<18;i++)f.rect(cellRand(i,735)*173,94+i%2,5+cellRand(i,736)*12,1,i%3?teal:frost);
  const spr:Spr={w:fb.w,h:fb.h,data:fb.data,density};
  spr.mip=halve(spr);spr.mip.mip=halve(spr.mip);
  cache.set(key,spr);
  return spr;
}

export function drawIsland(fb:FB,s:Seg,kind:Island,d:1|2,fog:number,haze:Col,time:number,water?:LakeWater){
  const width=s.W1*(kind==='shoal'?5.4:kind==='islet'?8.1:7.5);
  const center=s.X1+s.W1*(kind==='shoal'?8.5:kind==='islet'?11.8:10.1);
  if(center-width/2>fb.w||center+width/2<0)return;
  let spr=art(kind,d),scale=width/spr.w;
  while(spr.mip&&scale<.61){spr=spr.mip;scale*=2;}
  const air=fog+(1-fog)*.1;
  fb.blit(spr,center,s.Y1,scale,{fog:air,fogCol:haze});
  water?.reflect(spr,center,s.Y1,scale,false,.69*(1-air),time);
}
