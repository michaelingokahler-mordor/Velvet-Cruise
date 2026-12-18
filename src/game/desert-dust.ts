import { rgb, type FB } from '../core/fb';
import type { WindVector } from './weather';
import type { Seg } from './track';
import { cellRand } from './terrain';

const pale=rgb(0xffe6aa),glow=rgb(0xffcc78);
// Lift sand from fixed patches of open ground. The tails stretch downwind
// before the lateral force arrives. Clip at the verge, behind all traffic.
export function desertDust(fb:FB,s:Seg,z:number,time:number,wind:WindVector,fog:number) {
  if(z<850||z>5940||Math.abs(z-3360)<124||s.W1<4||fog>.84)return;
  const cell=Math.floor(z/34);
  if(z%34!==Math.floor(cellRand(cell,790)*26))return;
  const open=(z<1600||z>2750&&z<3430||z>4400&&z<5170);
  if(!open&&cell%3!==0)return;
  const seed=cellRand(cell,791),side=seed>.5?1:-1;
  const w=s.W1,x=s.X1+w*side*(2.28+cellRand(cell,796)*1.58);
  const energy=Math.hypot(wind.side,wind.forward);
  const dir=wind.side,scale=(.87+energy*.72)*(open?1:.62);
  const alpha=(1-fog)*(.74+.26*energy)*Math.min(1,Math.max(0,(s.cz1-3300)/3400));
  const edge=s.X1+side*w*1.41;
  if(!alpha||x+3*w<0||x-3*w>fb.w)return;
  const strip=(cx:number,y:number,r:number,h:number,a:number,shine=false)=>{
    const l=side>0?Math.max(edge,cx-r):cx-r,b=side<0?Math.min(edge,cx+r):cx+r;
    if(l<b)fb.rectA(l,y,b-l,Math.max(1,h),shine?pale:glow,a*alpha);
  };
  const t=time*.52+seed*3;
  const y=s.Y1-w*.045;
  strip(x,y-w*.05,w*.74,w*.08,.26);
  for(let i=0;i<8;i++){
    const u=(t+i*.381966)%1,bell=4*u*(1-u);
    const cx=x+w*(dir*u*1.94+(cellRand(cell,810+i)-.5)*1.12);
    const lift=w*scale*(.085+.30*u)*(.58+cellRand(cell,802+i)*.76);
    const r=w*(.22+.32*u+.23*Math.abs(dir));
    strip(cx,y-lift*.54,r,lift*.54,.24*bell);
    strip(cx+dir*r*.28,y-lift*.87,r*.84,lift*.42,.29*bell,true);
    strip(cx+dir*r*.55,y-lift*1.11,r*.57,lift*.25,.26*bell,true);
    strip(cx+dir*r*1.12,y-lift*.93,r*.79,.025*w,.47*bell,true);
  }
}
