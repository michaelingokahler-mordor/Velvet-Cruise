import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { cellRand } from './terrain';

const cache=new Map<string,Spr>();
const [ink,shade,oak,wood,orange,straw,cream]=[0x332333,0x552f36,0x7d4235,0xb2623e,0xe68c47,0xffc767,0xffecb2].map(rgb);
const [night,olive,sage,green,lemon]=[0x3a3332,0x68512c,0x7b792e,0xb5a337,0xfdd752].map(rgb);
const [grape,iron,stone,teal]=[0x542a3f,0x464758,0x9da1a1,0x395b59].map(rgb);

type Detail='cottonwood'|'scrub'|'sandstone'|'freight';
/** Foreground detail, shaded for late afternoon. All silhouettes meet the
 * last scanline, so bushes and loading bays can share a terrain anchor. */
export function vergeArt(kind:Detail,index:number,d:1|2):Spr {
  const key=kind+index+d,prior=cache.get(key);
  if(prior)return prior;
  const h=kind==='cottonwood'?145:68,fb=new FB(144*d,h*d),s=new ScaledSurface(fb,d);
  const r=s.rect.bind(s),p=(c:Col,...a:number[])=>s.poly(a,c);
  let seed=index*647;
  const rand=(n:number)=>Math.floor(cellRand(seed++,527)*n);
  function stroke(x:number,y:number,u:number,v:number,t:number,c:Col) {
    const n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
    for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,t,t,c);
  }
  function tuft(x:number,y:number,k:number){
    r(x-k,y-2,k*1.7,2,oak);
    for(let j=0;j<8;j++){
      const dx=rand(k*2)-k,dy=rand(k)+3;
      p(j%3===0?orange:j%3===1?olive:straw,x+dx,y-dy,x+2,y-2,x-3,y);
    }
  }
  function foliage(x:number,y:number,w:number,c:Col,l:Col){
    const t=w*.72;
    p(c,x-w,y,x-w*.6,y-t,x+w*.52,y-t,x+w,y-.23*t,x+w*.75,y+.65*t,x,y+t,x-w*.8,y+.5*t);
    p(l,x-w,y,x-w*.6,y-t,x+w*.52,y-t,x+w*.2,y-.53*t,x-.44*w,y-.35*t);
    for(let j=0;j<7;j++){
      const dx=x+rand(w*2)-w,dy=y+rand(w)-.6*w;
      r(dx,dy,2+rand(4),2,dy<y?l:c);
    }
  }
  r(17,h-4,89,3,oak);r(36,h-3,65,3,shade);
  if(kind==='cottonwood'){
    const trunk=68+rand(13);
    const branch=(x:number,y:number,u:number,v:number,k:number)=>{
      stroke(x,y,u,v,k,ink);stroke(x,y,u,v,k*.6,oak);stroke(x,y,u,v,1.5,orange);
    };
    branch(trunk,h-12,trunk-4,87,9);branch(trunk-4,87,trunk+4,55,6);
    p(ink,trunk-12,h-2,trunk+2,h-23,trunk+14,h-3);
    const autumn=index===1||index===4;
    for(let i=0;i<6;i++){
      const x=24+i*18+rand(9),y=29+Math.abs(i-2)*13+rand(17);
      branch(trunk,89+rand(23),x,y,4);
      foliage(x,y,20,night,olive);
      for(let j=0;j<8;j++)foliage(x-14+rand(28),y-13+rand(27),7+rand(9),
        autumn?j%2?oak:wood:j%2?olive:sage,autumn?orange:green);
      for(let j=0;j<3;j++)foliage(x-10+rand(20),y-15+rand(9),7,autumn?orange:green,autumn?straw:lemon);
    }
    tuft(54,h,17);tuft(93,h,11);
  }else if(kind==='freight'){
    function chest(x:number,y:number,w:number){
      r(x,y-w,w,w,ink);r(x+2,y-w+2,w-4,w-4,wood);
      for(let i=6;i<w;i+=6)r(x+i,y-w+2,1,w-4,oak);
      stroke(x+3,y-6,x+w-5,y-w+3,4,shade);stroke(x+3,y-6,x+w-5,y-w+3,2,orange);
      r(x+1,y-w,w-2,2,straw);r(x+5,y-w+5,9,5,cream);r(x+6,y-w+7,6,1,oak);
    }
    if(index===1){
      for(let j=0;j<3;j++)for(let i=0;i<6-j;i++){
        const x=15+i*19+j*10,y=h-15-j*12;
        r(x,y,18,13,ink);r(x+2,y+2,14,9,iron);r(x+1,y+1,15,2,stone);
        r(x+5,y+5,7,5,shade);
      }
    }else{
      chest(14,h-3,34);chest(48,h-3,32);chest(39,h-36,29);
      if(index===2)chest(84,h-3,24);
      else{
        r(72,34,61,24,ink);r(74,37,57,14,teal);r(72,34,61,3,straw);
        for(const x of [81,111]){
          r(x,52,15,14,ink);r(x+2,54,11,10,stone);r(x+5,56,5,5,ink);
        }
      }
    }
    tuft(116,h,9);
  }else{
    if(kind==='sandstone'){
      for(let i=0;i<4;i++){
        const x=7+i*27,y=h-4,w=27+rand(27),b=11+rand(i===1?51:25);
        p(grape,x,y,x+5,y-b*.68,x+w*.33,y-b,x+w*.78,y-b+2,x+w,y-b*.4,x+w,y);
        p(oak,x+3,y-1,x+6,y-b*.67,x+w*.4,y-b+2,x+w*.88,y-b*.5,x+w*.5,y-3);
        p(wood,x+5,y-b*.66,x+w*.33,y-b,x+w*.76,y-b+2,x+w*.4,y-b*.51);
        p(orange,x+5,y-b*.65,x+w*.35,y-b,x+w*.6,y-b+1);
        r(x+6,y-b*.45,w*.56,1,orange);
      }
    }else{
      for(let i=0;i<6;i++){
        const x=35+rand(75),y=h-4;
        foliage(x,y-8,11+rand(8),night,olive);foliage(x,y-13,8+rand(8),sage,green);
        if(index%2===0)r(x,y-18,3,3,lemon);
      }
      if(index%3===0){
        const x=index===0?34:108;
        for(let i=0;i<8;i++){
          const a=x-21+i*6,b=h-23-rand(35);
          p(teal,x-6,h-5,a,b,x+4,h-5);stroke(x,h-9,a,b,1,straw);
        }
      }
    }
    tuft(18,h,10);tuft(87,h,6);tuft(120,h,14);
  }
  const spr:Spr={w:fb.w,h:fb.h,data:fb.data,density:d};
  spr.mip=halve(spr);spr.mip.mip=halve(spr.mip);cache.set(key,spr);
  return spr;
}
