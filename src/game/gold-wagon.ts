import { FB, halve, rgb, type Spr, type Col } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

const cache = new Map<number,Spr>();

/** Parked facing right. Both axles have the same footprint under the canvas
 * and the open load, with the near tyres spanning logical x = 10 to 70. */
export function goldWagon(open:boolean,density:1|2):Spr {
  const key=(open?2:0)+density;
  let sprite=cache.get(key);
  if(!sprite){
    const dst=new FB(80*density,64*density);
    paint(new ScaledSurface(dst,density),open);
    sprite={w:dst.w,h:dst.h,data:dst.data,density};
    sprite.mip=halve(sprite);
    sprite.mip.mip=halve(sprite.mip);
    cache.set(key,sprite);
  }
  return sprite;
}

const [black,ink,oak,wood,clay,copper,wheat,cream,white,red,wine,iron,steel,teal]=[
  0x170f20,0x38212b,0x6a332b,0x9e4c31,0xc67343,0xe29b59,0xffc880,0xffe6af,0xfff4d0,
  0xb7382d,0x702433,0x424055,0x9da2a0,0x29605b,
].map(rgb);

function paint(f:ScaledSurface,open:boolean){
  const u=1/f.scale;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>f.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>f.poly(p,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1){
    const n=Math.max(Math.abs(x-a),Math.abs(y-b))*f.scale;
    for(let i=0;i<=n;i++)r(x+(a-x)*i/n,y+(b-y)*i/n,t,t,c);
  }
  function disc(x:number,y:number,rad:number,c:Col){
    for(let j=-rad;j<rad;j+=u){
      const w=Math.round(Math.sqrt(rad*rad-(j+u*.5)**2)/u)*u;
      r(x-w,y+j,2*w,u,c);
    }
  }
  function wheel(x:number,y:number,n:number){
    disc(x,y,n,black);disc(x,y,n-1,wood);disc(x,y,n-2,copper);disc(x,y,n-3,ink);
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5+.1;
      const dx=x+(n-2)*Math.cos(a),dy=y+(n-2)*Math.sin(a);
      line(x,y,dx,dy,clay,1.5);line(x,y,dx,dy,wheat,u);
    }
    disc(x,y,4,oak);disc(x,y,3,iron);disc(x,y,2,steel);r(x-1,y-1,1,1,white);
  }
  function parcel(x:number,y:number,w:number,h:number){
    r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,clay);
    r(x+1,y+1,w-2,2,wheat);r(x+1,y+h-4,w-2,2,wood);
    line(x+1,y+h-3,x+w-4,y+2,oak,2);line(x+1,y+h-4,x+w-4,y+1,copper);
    for(const i of [2,w-5])r(x+i,y+1,2,h-2,oak);
  }
  poly(ink,7,61,23,58,66,59,76,62,69,63,18,64);
  r(15,62,53,2,ink);
  // Far wheels, drop axles and paired hitch shafts.
  disc(33,49,11,black);disc(64,49,9,black);
  poly(ink,12,39,62,38,67,48,19,51);r(18,47,45,2,oak);
  for(const [x,y] of [[61,40],[55,44]]){
    line(x,y,76,y+6,ink,3);line(x,y,76,y+6,copper);
  }
  r(13,30,51,13,ink);
  if(!open){
    // Five ribs, a folded front flap and a shadowed three-quarter opening.
    poly(ink,7,37,8,18,12,10,19,5,50,5,58,8,64,16,67,31,64,38);
    poly(wheat,9,35,10,18,14,11,20,7,51,7,58,12,48,34);
    poly(cream,10,29,11,17,15,11,20,7,51,7,45,15,41,26,28,30);
    poly(white,15,12,20,7,51,7,46,12,28,15);
    for(const x of [19,28,37,46]){
      line(x,8,x-5,16,copper);line(x-5,16,x-7,33,copper);
      line(x+1,8,x-4,16,white);line(x-4,16,x-6,29,cream);
      r(x-7,33,2,4,oak);
    }
    poly(oak,40,35,42,19,45,12,51,8,57,9,63,16,66,32,63,36);
    poly(cream,41,32,44,17,48,11,54,9,60,14,64,23,64,33);
    poly(ink,44,33,46,20,50,15,56,14,61,21,62,33);
    poly(wood,47,33,48,21,51,18,55,17,52,33);
    poly(wheat,47,14,58,13,61,18,53,21,47,19);
    parcel(46,25,15,11);
  }else{
    // Oak cask, tied sack, two tea chests and a rolled blanket.
    poly(ink,14,35,12,25,14,15,29,15,31,25,30,35);
    r(15,16,13,19,wood);r(16,16,4,19,copper);r(22,16,2,19,clay);
    for(const y of [16,22,30]){r(13,y,17,3,iron);r(14,y,10,1,steel);}
    poly(oak,36,32,40,20,47,14,46,10,54,10,52,15,59,23,61,34);
    poly(cream,39,32,42,21,50,14,55,21,48,31);
    r(47,14,6,2,oak);parcel(26,21,22,16);parcel(47,25,16,12);
    r(23,12,23,10,ink);r(24,13,21,7,teal);r(25,13,19,2,steel);
    for(const x of [28,39])r(x,12,2,10,oak);
    for(const x of [10,33,62]){r(x,26,4,18,oak);r(x,26,2,18,copper);}
  }
  // Sunlit top rail, red boards and recessed front panel.
  poly(black,6,34,47,34,66,31,64,43,47,47,9,46);
  r(9,35,38,9,red);r(9,35,38,2,wheat);r(10,40,37,1,wine);
  poly(wood,48,36,64,33,63,42,48,45);
  line(48,35,64,32,copper,2);line(49,40,63,37,oak);
  for(const x of [11,33,44]){r(x,35,3,10,oak);r(x,35,1,8,clay);r(x+1,37,1,1,steel);}
  r(10,44,36,2,wood);r(34,48,11,3,clay);
  wheel(23,51,13);wheel(59,53,11);
}
