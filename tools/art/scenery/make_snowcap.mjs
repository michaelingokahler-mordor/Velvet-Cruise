// Pixel art for Snowcap Pass. Coordinates are Classic pixels, anchored at
// bottom centre. Plus adds timber seams and highlights in the native packer.
import {PNG} from 'pngjs';
import {writeFileSync} from 'node:fs';

const ice=0xcae0f6,blue=0x94acd0,white=0xfff7ec,slush=0x647ca6;
const ink=0x37283b,wood=0x764239,amber=0xc67645,honey=0xffb440;
function sprite(name,w,h,paint) {
  const img=new PNG({width:w,height:h});
  const rect=(x,y,width,height,color)=>{
    if(x<0||y<0||x+width>w||y+height>h)throw Error('Bounds '+name+' '+[x,y,width,height]);
    for(let i=y;i<y+height;i++)for(let j=x;j<x+width;j++)
      img.data.writeUInt32BE(color*256+255,(i*w+j)*4);
  };
  paint(rect,w,h);
  writeFileSync(new URL('out/'+name+'.png',import.meta.url),PNG.sync.write(img));
}
function stack(r,x,y) {
  r(x,y+3,28,12,ink);
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const u=x+i*5+1+(j%2)*2,v=y+2+j*4;
    r(u,v,4,4,wood);r(u,v,3,3,amber);r(u+1,v+1,1,1,ink);
  }
  r(x,y,28,4,blue);r(x,y,28,2,white);r(x+6,y-2,15,2,white);
  r(x+17,y+2,7,3,ice);r(x+19,y+3,3,3,ice);
}
function glass(r,x,y,panes,h) {
  const w=panes*6;
  r(x-2,y-2,w+5,h+5,ink);r(x-1,y-1,w+3,h+2,amber);
  r(x,y,w+1,h,wood);
  for(let j=0;j<panes;j++){
    const a=x+j*6+1;
    r(a,y,5,h,honey);r(a+1,y+1,4,h-4,0xffee9e);r(a,y+4,5,1,wood);
  }
  r(x-2,y+h+1,w+5,2,ice);
}
function cabin(r,lodge) {
  // Stone plinth, notched timber walls and chimney.
  const peak=lodge?66:34;
  r(5,68,94,8,ink);r(7,70,89,4,slush);r(8,70,88,1,ice);
  const chimney=lodge?20:75;
  r(chimney,8,10,26,ink);r(chimney+1,9,7,23,wood);
  for(let i=0;i<5;i++)r(chimney+1+i%2*4,10+i*4,3,3,amber);
  r(chimney-2,6,14,4,ink);r(chimney-2,4,14,3,white);
  r(6,29,92,41,ink);
  for(let j=0;j<9;j++){
    const y=31+j*4;
    r(7,y,90,3,wood);r(10,y,57,1,0xa35e40);
    r(7,y,2,2,amber);r(94,y,2,2,amber);
  }
  // Sloping roof behind the front gable, with icicles and blue eaves.
  for(let j=0;j<21;j++){
    const x=15-Math.floor(j*.65);
    r(x,15+j,104-x*2,1,j<3?white:j<13?ice:j<17?blue:j<19?slush:ink);
  }
  for(const x of [6,12,35,51,60,78,88,92])r(x,32,2,3+x%5,ice);
  for(let j=0;j<31;j++){
    const spread=j+2;
    r(peak-spread,6+j,spread*2,1,j%3?wood:ink);
    for(const side of [-1,1]){
      const x=peak+side*j;
      r(x-4,6+j,9,5,ink);r(x-4,4+j,9,4,amber);
      r(x-4,2+j,9,4,blue);r(x-4,1+j,9,3,side===1?ice:white);
    }
  }
  r(peak-5,1,11,4,white);
  glass(r,peak-6,21,2,10);
  for(const d of [-27,-15,14,26]) {
    r(peak+d-1,36,4,33,ink);r(peak+d,36,2,32,amber);
  }
  // A snow-capped balcony with gaps between the balusters.
  for(let x=peak-22;x<=peak+22;x+=4)r(x,32,2,8,ink);
  r(peak-24,31,49,3,wood);r(peak-24,30,49,2,white);
  r(peak-25,39,51,4,ink);r(peak-25,39,51,1,amber);
  glass(r,lodge?14:67,43,3,13);
  r(peak-8,46,16,24,ink);r(peak-6,48,12,21,amber);
  r(peak-5,49,10,20,wood);r(peak-4,50,8,8,honey);
  r(peak-3,51,6,6,0xffee9e);r(peak+3,61,2,2,honey);
  for(let i=0;i<3;i++){
    r(peak-10-i*2,67+3*i,20+i*4,3,ink);
    r(peak-10-i*2,67+3*i,20+i*4,1,ice);
  }
  if(lodge) {
    // Covered porch under the dormer.
    r(38,42,56,4,ink);r(40,40,52,3,blue);r(42,39,48,2,white);
    for(const x of [45,82]){r(x,46,5,23,ink);r(x+1,46,2,23,amber);}
    for(const x of [42,80]){r(x,56,11,2,ice);r(x,58,11,2,ink);}
  }
  stack(r,lodge?3:74,60);
  r(lodge?84:1,72,17,4,ice);r(lodge?86:3,70,11,3,white);
}
sprite('cabin_alpine_lit',104,76,r=>cabin(r,false));
sprite('cabin_lodge_lit',104,76,r=>cabin(r,true));
sprite('snow_woodpile',38,20,r=>stack(r,5,5));

// Vary the heights of snow pillows within a bough, leaving some dark
// needles exposed. Each tree retains the silhouette at the original scale.
function conifer(r,w,h,heavy) {
  const cx=w/2,tiers=heavy?8:6;
  r(cx-2,9,5,h-9,ink);r(cx+1,14,1,h-15,0x956352);
  for(let j=0;j<tiers;j++){
    const y=Math.floor(j*(h-26)/tiers)+3+(j%3===2?3:0);
    const rad=Math.round(5+j*(w/2-6)/(tiers-1))-(j%3===2?2:0);
    for(let x=-rad;x<=rad;x++){
      const u=Math.abs(x)/rad,t=Math.floor((x+rad+j)/3),v=(t*7+j*3)%5;
      if(u>.84&&(x>0?j%3===1:j%3===0))continue;
      const run=Math.floor(Math.pow(u,.82)*(heavy?16:12))+v%3+(x>0?j%4:0);
      const sy=y+run,depth=Math.round((heavy?19:12)*(1-u*.58))+v;
      const a=cx+x;
      r(a,sy,1,depth,x<0?0x193644:0x173048);
      r(a,sy,1,depth-3,x<0?0x39716c:0x25535b);
      if(v<2)r(a,sy+3,1,depth-5,0x275764);
      if((heavy&&(v!==1||u<.65))||v>2||u<.29){
        const layer=Math.min(depth-2,(heavy?5:3)+v);
        r(a,sy-1,1,layer,x<0?slush:0x536d96);
        r(a,sy-1,1,layer-2,x<0?ice:blue);
        if(x<2)r(a,sy-1,1,heavy?3:1,white);
      }
    }
  }
  r(cx-1,0,3,8,ice);r(cx-1,0,1,7,white);
}
sprite('snow_spruce',58,124,(r,w,h)=>conifer(r,w,h,true));
sprite('snow_larch',40,74,(r,w,h)=>conifer(r,w,h,false));
sprite('snow_marker',10,60,r=>{
  r(3,0,4,60,ink);r(4,0,2,60,slush);
  for(const y of [5,23]){r(3,y,4,11,0xe8522c);r(3,y,1,11,honey);}
  r(3,1,4,3,white);r(4,18,2,3,white);
  r(0,55,10,5,blue);r(2,53,6,4,ice);
});
sprite('snow_lip',54,20,r=>{
  for(let x=0;x<54;x++){
    const y=Math.floor(18-Math.max(0,13-Math.abs(x-16)*.76,9-Math.abs(x-32)*.48));
    r(x,y,1,20-y,blue);r(x,y,1,Math.max(1,17-y),ice);
    r(x,y,1,Math.max(1,Math.floor((18-y)*.51)),white);
  }
});
