import { rgb, mix, type Col, type FB, type Spr } from '../core/fb';
import type { SpriteBank } from '../core/assets';
import type { Seg } from './track';
import { SPR_S, ROAD_W } from './config';
import { industrialSite } from './thunder-industry';
import { cityBlock } from './thunder-skyline';
import { stopArt } from './thunder-stop';
import { bridgePortal, LEG, PORTAL_SCALE } from './thunder-art';
import { cellRand, vnoise } from './terrain';

const water=rgb(0x435566),silver=rgb(0x687a89),deck=rgb(0x545863);
const post=rgb(0x495568),cap=rgb(0xb7bdbe),steel=rgb(0x727d89),concrete=rgb(0x666d77);
const glass=rgb(0x506273),glassLight=rgb(0x667989),copper=rgb(0xbd7353),mark=rgb(0xfac37d);
const stay=rgb(0xbec5ce),wire=rgb(0x363b4b);

export function highwayStructures(fb:FB,bank:SpriteBank,s:Seg,density:1|2,tint:number[],fog:number,haze:Col):void {
  const g=s.highway!;
  function draw(art:Spr,x:number,size:number,flip=false) {
    let factor=size*SPR_S*s.S1/(art.density??1);
    const cx=s.X1+x*s.W1,w=art.w*factor;
    if(cx+w/2<0||cx-w/2>=fb.w)return;
    while(art.mip&&factor<.6){art=art.mip;factor*=2;}
    if(x!==0)fb.rectA(cx-w*.48,s.Y1-1,w*.97,Math.max(1,w*.025),wire,.53*(1-fog));
    fb.blit(art,cx,s.Y1,factor,{flip,tr:tint[0],tg:tint[1],tb:tint[2],fog,fogCol:haze});
  }
  if(g.site){
    const {kind,x,scale,flip}=g.site;
    const art=kind==='fuel'||kind==='fuelSign'||kind==='truckStop' ? stopArt(kind,density)
      : kind==='wharf'||kind==='offices'||kind==='crown'||kind==='tenements'
      ? cityBlock(kind,density) : industrialSite(kind,density);
    draw(art,x,scale,flip);
  }
  if(g.feeder!==undefined&&g.feeder%96===0){
    const pole=bank.get('pylon');
    if(pole)draw(pole,-4.05,3.8);
  }
  if(g.tower===0){
    const base=bank.get('gantry');
    if(base)draw(bridgePortal(base),0,PORTAL_SCALE);
  }
}

// Span a projected segment with a narrow ribbon. Expand perpendicular to
// its screen direction, so a nearly vertical wire does not become a dot.
function cable(fb:FB,x:number,y:number,u:number,v:number,w:number,color:Col):void {
  if(Math.max(x,u)<-w||Math.min(x,u)>fb.w+w||Math.max(y,v)<-w||Math.min(y,v)>fb.h+w)return;
  const dx=u-x,dy=v-y,len=Math.max(.001,Math.sqrt(dx*dx+dy*dy));
  const ax=dx/len,ay=dy/len;
  const a=ay*w,b=ax*w;
  x-=ax*.38;y-=ay*.38;u+=ax*.38;v+=ay*.38;
  fb.poly([x+a,y-b,u+a,v-b,u-a,v+b,x-a,y+b],color);
}

// Water fills the space beyond the parapet. Between the two towers the
// carriageway, deck edge, cable anchors and portal feet all share the grade.
export function highwayEdge(fb:FB,s:Seg,n:Seg,right:boolean,f:(c:Col)=>Col,
  x0:number,x1:number,y0:number,y1:number):void {
  const g=s.highway!,b=n.highway,dir=right?1:-1,z=g.z;
  const h0=(right?g.right:g.left)*(1-(s.forkLand?.blend??0));
  const h1=b?(right?b.right:b.left)*(1-(n.forkLand?.blend??0)):0;
  const near=h0*s.S1,far=h1*s.S2;
  const panel=(low:number,high:number,c:Col)=>fb.poly([x0,y0-near*low,x1,y1-far*low,x1,y1-far*high,x0,y0-near*high],f(c));
  if((g.bridge>0||g.apron===dir)&&y0>y1){
    const outer=right?fb.w:0;
    const across=(a:number,u:number,v:number,w:number,c:Col)=>{
      if(right)fb.trap(y1,u,w,y0,a,v,f(c));
      else fb.trap(y1,w,u,y0,v,a,f(c));
    };
    if(g.apron===dir){
      across(x0,x1,s.X1+dir*s.W1*12,s.X2+dir*s.W2*12,z%32===0?concrete:deck);
      if(z%10<7)across(x0+dir*s.W1*.25,x1+dir*s.W2*.25,x0+dir*s.W1*.29,x1+dir*s.W2*.29,steel);
    }
    if(g.bridge>0){
      const t=g.bridge;
      across(s.X1+dir*s.W1*1.42,s.X2+dir*s.W2*1.42,x0,x1,mix(rgb(0x405741),deck,t));
      const glitter=cellRand(z,2780);
      across(x0,x1,outer,outer,mix(rgb(0x405741),glitter>.81?silver:water,t));
      const edge0=s.X1+dir*s.W1*1.48,edge1=s.X2+dir*s.W2*1.48;
      across(edge0,edge1,edge0+dir*.028*s.W1,edge1+dir*.028*s.W2,mix(deck,cap,t));
    }
  }
  if(!right&&g.feeder!==undefined&&g.feeder<384){
    const t=g.feeder%96;
    for(const sign of [-1,1]){
      const lateral=-4.05*ROAD_W+sign*28.5*SPR_S*3.8;
      const rise=(j:number)=>SPR_S*3.8*(91-14*(1-((j-48)/48)**2));
      cable(fb,s.X1+lateral*s.S1,y0-rise(t)*s.S1,s.X2+lateral*s.S2,y1-rise(t+1)*s.S2,
        Math.max(.54,s.S1*16),f(wire));
    }
  }
  if(g.tower!==undefined){
    const t=g.tower,unit=SPR_S*PORTAL_SCALE;
    const leg=dir*LEG*unit;
    for(let i=0;i<5;i++){
      const length=23+i*13;
      if(t< -length||t>=length)continue;
      const rise=(d:number)=>(8+(176+i*18)*(1-Math.abs(d)/length))*unit;
      cable(fb,s.X1+leg*s.S1,y0-rise(t)*s.S1,s.X2+leg*s.S2,y1-rise(t+1)*s.S2,
        Math.max(.67,40*s.S1),f(stay));
    }
  }
  if(Math.min(x0,x1)>fb.w+4||Math.max(x0,x1)<-4||Math.max(near,far)<.28)return;
  if(Math.max(h0,h1)<=520){
    // Both ends are projected from the same boundary used by Race.hitWall.
    // The W-beam runs between posts, turning and rising with the road.
    if(g.bridge>.05){panel(0,.48,concrete);panel(.42,.51,cap);}
    else panel(0,.12,post);
    if(z%6===0){
      const w=Math.max(1,76*s.S1);
      fb.rect(x0-w*.5,y0-near*.9,w,near*.92,f(post));
      fb.rect(x0-w*.3,y0-near*.89,w*.4,near*.9,f(steel));
    }
    panel(.57,.98,post);panel(.71,.93,steel);panel(.93,1.05,cap);
    if(z%24===0&&near>2)fb.rect(x0,y0-near*.93,Math.max(1,110*s.S1),Math.max(1,near*.22),f(right?mark:cap));
    return;
  }
  const urban=z>2220&&z<4160;
  panel(0,1,concrete);
  if(h0>520||h1>520){
    panel(.25,.94,urban?(z%60<30?glass:glassLight):steel);
    panel(.26,.31,urban?copper:post);
    if(near>7){
      panel(.61,.65,urban?post:glassLight);
      if(urban)panel(.87,.91,steel);
      if(z%15===0)fb.rect(x0-1,y0-near,Math.max(1,82*s.S1),near*.85,f(post));
    }
  }
  panel(.92,1,cap);
  if(z%24===0&&near>2)fb.rect(x0,y0-near*.81,Math.max(1,95*s.S1),Math.max(1,near*.22),f(mark));
}

// Reflections stay in world space. Only the wet shoulder of each lane
// catches the sky. Dashes and headlights are drawn over this layer.
export function rainSheen(fb:FB,s:Seg,tar:Col,amount:number):void {
  const z=s.highway!.z;
  if(amount<.08||s.W1<7)return;
  for(const sign of [-1,1]){
    const cell=Math.floor(z/75),u=z-cell*75;
    const center=.63+cellRand(cell,2800+sign)*.27;
    const a=1-Math.abs(2*u/75-1),b=1-Math.abs(2*(u+1)/75-1);
    const spread=(.04+.095*cellRand(cell,2803+sign));
    const x0=s.X1+sign*center*s.W1,x1=s.X2+sign*center*s.W2;
    const w0=s.W1*spread*a,w1=s.W2*spread*b;
    const k=amount*(.13+.14*vnoise(z/9,2805+sign));
    fb.trap(s.Y2,x1-w1,x1+w1,s.Y1,x0-w0,x0+w0,mix(tar,silver,k));
    if(w0>2&&cellRand(z,2808+sign)>.4)fb.trap(s.Y2,x1-w1*.26,x1+w1*.52,
      s.Y1,x0-w0*.26,x0+w0*.52,mix(tar,s.highway!.bridge>.5?mark:cap,k*.44));
  }
}
