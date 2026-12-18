import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

export type GoldFolk='cowboy'|'lady'|'miner'|'porter'|'band'|'photographer';
const cache=new Map<string,Spr>();

/** Groups share a small pool of shadow at the level of the boardwalk. */
export function goldFolk(kind:GoldFolk,density:1|2):Spr {
  const key=kind+density;
  let art=cache.get(key);
  if(!art){
    const target=new FB(104*density,68*density);
    paint(new ScaledSurface(target,density),kind);
    // The plate camera stands on the right, facing the approaching driver.
    if(kind==='photographer')for(let i=0;i<target.data.length;i+=target.w)
      target.data.subarray(i,i+target.w).reverse();
    art={w:target.w,h:target.h,data:target.data,density};
    art.mip=halve(art);
    art.mip.mip=halve(art.mip);
    cache.set(key,art);
  }
  return art;
}

const [black,ink,soot,umber,cedar,clay,copper,straw,cream]=[
  0x180f22,0x291e32,0x4c3041,0x683339,0x93492e,0xc96b3d,0xe89a5c,0xffcb89,0xffedc4,
].map(rgb);
const [night,navy,sea,teal,mint,slate,zinc,tin,linen]=[
  0x192139,0x23405c,0x216381,0x2dafad,0x9be2cd,0x455068,0x697b87,0xb6b9b1,0xe8cda3,
].map(rgb);
const [port,wine,red,coral,brass,gold]=[0x581b30,0x90233c,0xd02231,0xff5743,0xc68130,0xffc247].map(rgb);
const glow=(hex:number)=>(rgb(hex)&0xfeffffff)>>>0;

function paint(f:ScaledSurface,kind:GoldFolk):void {
  const d=f.scale,u=1/d,r=f.rect.bind(f);
  const p=(c:Col,...points:number[])=>f.poly(points,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1){
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))*d));
    for(let i=0;i<=n;i++)r(x+(a-x)*i/n,y+(b-y)*i/n,t,t,c);
  }
  function oval(x:number,y:number,a:number,b:number,c:Col){
    for(let j=-b;j<b;j+=u){
      const dx=Math.round(a*d*Math.sqrt(1-((j+u*.5)/b)**2))/d;
      r(x-dx,y+j,dx*2,u,c);
    }
  }
  function shadow(x:number,a:number){
    oval(x,65,a,3,umber);oval(x-1,64,a-3,2,ink);
  }
  // An angled ankle, trouser cuff and the toe of a boot.
  function leg(x:number,y:number,knee:number,foot:number,side:number,c:Col,hi:Col){
    line(x,y,knee,51,ink,5);line(knee,51,foot,60,black,4);
    line(x,y,knee,51,c,4);line(knee,51,foot,57,c,3);
    line(x,y+3,knee,50,hi);line(knee,52,foot,56,hi);
    r(foot,58,4,6,ink);r(foot,58,3,1,umber);
    r(foot+(side<0?-3:0),62,7,2,black);r(foot+(side<0?-2:3),62,2,1,cedar);
  }
  function arm(x:number,y:number,a:number,b:number,g:number,h:number,c:Col,hi:Col,skin=straw){
    line(x,y,a,b,ink,4);line(a,b,g,h,ink,4);
    line(x,y,a,b,c,3);line(a,b,g,h,c,3);
    line(x,y,a,b,hi);line(a,b,g,h,hi);
    r(g,h,3,3,skin);r(g,h+2,3,1,clay);
  }
  function face(x:number,y:number,s:number,hair:Col,beard=false,skin=straw){
    oval(x,y+4,5,5,hair);
    r(x-3,y+1,6,7,clay);r(x-2+s,y+1,5,6,skin);
    r(x+(s>0?3:-5),y+4,2,2,skin);
    r(x+(s>0?1:-3),y+4,2,1,black);r(x+(s>0?-4:2),y+4,2,2,copper);
    r(x+(s>0?2:-4),y+5,2,1,straw);
    r(x+(s>0?1:-3),y+6,3,1,beard?hair:umber);
    if(beard){
      p(hair,x-4,y+6,x+4,y+6,x+3,y+9,x+s,y+10,x-3,y+9);
      r(x+s,y+7,2,1,clay);
    }
  }
  function brim(x:number,y:number,c:Col,edge:Col){
    p(ink,x-6,y+1,x-4,y-5,x+4,y-5,x+6,y+1);
    p(c,x-4,y,x-3,y-4,x+3,y-4,x+4,y);
    r(x-3,y-4,5,1,edge);r(x-5,y-1,10,2,umber);
    p(ink,x-10,y-2,x-6,y,x+6,y,x+10,y-2,x+9,y+1,x+5,y+3,x-6,y+3,x-10,y+1);
    r(x-8,y,16,2,c);r(x-8,y,15,1,edge);
  }

  if(kind==='cowboy'){
    shadow(53,49);
    // A piebald pony with tied reins, a red woven saddle blanket and stirrup.
    p(ink,79,23,88,23,93,29,95,45,99,53,94,52,90,42,88,33);
    line(89,26,93,43,soot,2);line(94,42,99,49,umber);
    for(const [x,k,b,light] of [[53,54,55,0],[83,90,88,0],[45,44,43,1],[78,82,79,1]]){
      p(ink,x-4,33,x+4,32,x+3,39,k+2,49,b+1,60,b-3,61,k-2,49,x-4,41);
      if(light){
        p(cedar,x-3,34,x+2,34,x+1,40,k+1,48,k-2,49,x-3,42);
        line(k-1,49,b-2,60,clay,2);r(b-2,56,3,5,cream);
      }
      r(b-4,60,6,3,black);r(b-4,61,3,1,slate);
    }
    p(ink,38,21,48,17,60,21,79,18,87,21,90,29,85,39,65,41,52,39,42,40,38,34);
    p(cedar,39,21,49,18,63,22,78,19,86,22,88,29,83,36,64,39,49,37,43,39,39,33);
    p(clay,44,21,53,20,65,23,76,19,84,21,87,26,74,25,62,31,44,28);
    p(linen,48,19,60,22,68,22,74,20,76,26,70,30,73,36,63,39,52,37,48,30);
    p(cream,77,20,82,20,87,23,86,29,82,34,81,27,77,26);
    p(ink,31,11,34,7,40,8,47,14,54,20,46,26,40,24);
    p(cedar,31,12,35,8,41,11,48,20,43,32,38,25,35,20);
    p(clay,35,9,38,10,44,17,42,23,38,20);
    p(ink,29,11,29,4,33,8,33,13);p(ink,33,10,37,3,37,10);
    p(ink,21,23,29,10,36,8,39,15,36,20,32,21,25,28,21,27);
    p(clay,22,23,30,11,35,10,37,16,29,21,25,26);
    p(cream,23,22,29,12,32,11,30,17,25,23);
    r(30,14,2,2,ink);r(30,14,1,1,cream);r(21,23,6,4,ink);r(22,24,2,1,tin);
    line(35,12,27,24,ink);line(24,19,30,23,umber,2);r(27,22,2,2,gold);
    p(port,51,19,74,19,73,32,53,33);
    r(53,21,19,10,red);r(53,29,19,1,gold);r(53,27,19,1,wine);
    r(56,24,3,15,umber);r(56,25,1,13,copper);
    p(ink,50,18,55,16,61,18,67,16,70,14,73,20,66,23,55,23);
    r(55,18,14,3,cedar);r(53,15,3,4,umber);r(53,15,3,1,copper);
    line(63,21,62,34,ink,2);r(60,33,6,5,brass);r(61,33,4,4,ink);
    line(27,24,37,34,ink);line(37,34,30,41,ink);
    // The wrangler leans back, holding the loop clear of the horse's legs.
    leg(16,40,14,12,-1,navy,sea);leg(21,40,23,23,1,navy,sea);
    arm(13,28,9,35,14,40,sea,mint);
    p(ink,13,26,21,24,27,28,25,39,27,46,13,44);
    p(teal,14,27,24,26,25,35,21,41,15,40);
    p(umber,14,26,17,27,18,41,13,41);p(cedar,22,27,26,27,25,40,21,40);
    r(13,40,13,3,black);r(18,40,4,2,gold);r(22,42,3,6,cedar);
    arm(24,28,28,34,29,38,sea,mint);line(31,40,32,49,ink);
    p(red,14,25,24,23,23,28,20,31);face(18,17,-1,ink,true);
    brim(18,16,copper,cream);
  }else if(kind==='lady'){
    shadow(51,26);
    // Layered silk skirt, bustle, lace apron and a small reticule.
    r(43,58,5,6,ink);r(56,58,5,6,ink);
    p(night,45,35,56,35,66,46,69,55,74,59,68,62,42,63,31,61,35,54);
    p(sea,47,36,56,36,62,44,65,53,70,59,52,61,35,60,39,49);
    p(teal,47,37,52,37,50,52,48,60,38,59,42,49);
    p(mint,47,39,45,52,41,57,42,51);p(teal,54,40,59,46,62,58,56,57);
    line(34,58,50,60,cream);line(49,60,70,58,linen);
    line(36,55,49,57,mint);line(49,57,66,55,teal);
    p(ink,43,23,54,22,59,27,55,37,44,37,41,29);
    p(sea,44,24,54,24,57,28,54,35,45,35);
    p(cream,45,24,52,23,48,31);
    r(44,34,13,3,port);r(44,34,12,1,coral);r(48,34,3,2,gold);
    arm(55,25,60,31,62,37,teal,mint);oval(56,27,4,4,teal);r(54,24,4,1,mint);
    line(63,39,61,44,ink);line(63,39,66,44,ink);oval(64,46,4,4,port);r(61,43,6,1,gold);
    face(49,15,-1,umber);oval(54,19,3,4,umber);r(52,21,2,2,gold);
    oval(48,16,9,2,port);r(44,12,9,4,wine);r(44,14,10,1,coral);r(52,12,3,3,cream);
    // The off-centre canopy leaves her face in silhouette against the sky.
    line(23,3,43,38,ink,2);line(23,3,42,37,brass);
    arm(41,25,36,31,38,33,teal,mint);oval(43,26,4,4,teal);r(41,23,4,1,mint);
    p(port,5,25,7,16,13,10,23,5,33,5,43,9,38,13,29,16,17,23,7,28);
    p(red,6,24,9,15,16,9,23,6,16,18);
    p(cream,7,25,14,14,23,6,21,14,17,22);
    p(coral,17,22,22,7,25,6,29,16);
    p(cream,28,16,24,6,31,7,37,12);
    p(red,37,12,29,6,36,6,43,9);
    for(const [x,y] of [[7,26],[16,21],[28,15],[37,11],[42,9]])r(x,y,2,3,straw);
    r(21,2,3,4,gold);
  }else if(kind==='miner'){
    shadow(50,45);
    leg(29,40,24,20,-1,navy,zinc);leg(34,41,36,37,1,slate,zinc);
    p(night,23,42,25,31,32,25,39,26,44,31,38,45);
    p(cedar,24,39,27,30,35,25,42,30,37,40);
    line(29,29,27,39,linen,2);line(38,28,34,40,linen,2);
    r(25,39,13,4,navy);r(26,39,10,1,sea);
    face(38,19,1,soot,true);
    p(umber,31,20,33,15,37,13,42,15,44,19,46,20,45,22,31,21);
    p(brass,32,19,34,15,39,14,43,17,43,19);r(32,19,14,2,gold);
    r(40,14,5,5,ink);r(41,15,4,3,glow(0xff9a32));r(42,15,2,2,glow(0xfffbc3));
    line(42,37,83,54,ink,3);line(41,37,83,53,cedar);
    arm(39,29,44,33,47,38,cedar,clay,copper);
    arm(29,29,34,37,42,39,clay,copper,copper);
    // A rough load of ore, a pick sticking up and an iron-bound cart.
    line(68,39,81,18,ink,3);line(69,39,82,18,copper);
    p(slate,74,14,82,15,90,21,93,27,85,21);line(75,14,83,16,tin);
    p(ink,50,41,64,31,79,33,92,42);
    for(const [x,y] of [[56,38],[74,36],[83,39],[65,34],[69,40]]){
      p(zinc,x-5,y+3,x-3,y-3,x+2,y-4,x+6,y+1,x+4,y+5);
      p(slate,x-4,y+3,x+2,y-3,x+5,y+1,x+4,y+4);
      line(x-3,y-3,x+2,y-4,gold,2);
    }
    for(const x of [59,83]){oval(x,58,6,6,black);oval(x,58,4,4,zinc);oval(x,58,2,2,ink);}
    p(ink,47,40,95,40,88,56,54,56);
    p(cedar,50,42,92,42,86,53,56,53);r(49,40,45,2,tin);r(53,47,36,2,umber);
    for(const x of [57,70,83]){r(x,42,3,13,night);r(x,42,1,10,zinc);r(x,45,2,1,straw);}
  }else if(kind==='porter'){
    shadow(53,42);
    // Bellhop's cap and piped livery. A carpetbag hangs from his left hand.
    leg(29,40,28,29,-1,night,navy);leg(35,40,36,38,1,night,navy);
    line(38,43,40,58,brass);
    arm(25,27,22,33,20,40,wine,coral);
    p(ink,24,26,32,23,40,25,42,33,39,41,42,47,24,47);
    p(wine,26,26,36,24,39,29,39,45,26,45);
    p(red,26,26,32,26,32,44,26,45);line(32,26,32,44,gold);
    r(25,44,15,2,brass);r(26,26,12,2,gold);
    for(const y of [30,35,40]){r(29,y,2,2,gold);r(35,y,2,2,gold);}
    arm(38,27,44,31,50,27,red,coral);r(47,29,3,3,gold);
    face(32,16,1,ink,false,copper);
    r(27,13,11,5,ink);r(28,13,9,4,red);r(28,16,10,1,gold);r(30,18,10,1,ink);
    function trunk(x:number,y:number,w:number,h:number,c:Col,edge:Col){
      r(x+Math.floor(w/2)-3,y-3,7,5,ink);r(x+Math.floor(w/2)-2,y-2,5,2,copper);
      r(x,y,w,h,black);r(x+1,y+1,w-2,h-2,c);
      r(x+1,y+1,w-2,2,edge);r(x+1,y+5,w-2,1,ink);
      for(const q of [x+3,x+w-6]){
        r(q,y,2,h,umber);r(q,y+4,2,3,gold);
        r(q,y,2,1,straw);r(q,y+h-2,2,1,brass);
      }
      r(x+Math.floor(w/2)-1,y+4,3,3,brass);
    }
    trunk(12,45,18,14,cedar,copper);
    r(52,19,3,40,ink);r(52,19,1,36,copper);r(50,19,7,2,brass);
    r(50,55,43,5,ink);r(50,55,43,1,brass);
    for(const x of [57,86]){oval(x,60,4,4,ink);oval(x,60,2,2,zinc);}
    trunk(55,40,37,15,cedar,clay);trunk(59,27,30,13,navy,sea);trunk(56,15,24,12,clay,straw);
    r(72,31,6,6,linen);r(73,32,4,2,red);r(84,42,5,5,cream);r(85,44,3,1,umber);
  }else if(kind==='band'){
    shadow(52,43);
    // One musician plucks an upright bass while the other strums a banjo.
    leg(26,41,22,20,-1,slate,zinc);leg(30,41,31,34,1,navy,sea);
    p(ink,18,27,26,24,34,26,39,44,21,45);
    p(red,20,28,28,26,34,27,35,40,22,42);
    p(cream,24,26,30,26,29,34);
    r(22,39,15,4,ink);r(28,39,4,3,brass);
    face(26,18,1,ink,true,copper);brim(26,18,straw,cream);
    p(port,24,27,31,27,34,34,29,32);
    arm(32,27,39,29,46,22,wine,coral);
    r(42,56,2,8,ink);line(42,43,48,9,black,4);line(43,43,49,10,clay,2);
    oval(50,10,3,4,umber);r(46,8,8,2,brass);r(45,12,9,2,brass);
    oval(44,37,8,8,ink);oval(42,51,11,11,ink);
    oval(44,37,7,7,clay);oval(42,51,10,10,cedar);
    p(clay,38,39,48,39,48,55,39,57);oval(41,51,7,7,clay);
    line(40,34,38,38,copper,2);line(35,47,34,51,straw);
    line(43,50,46,27,ink,3);line(44,50,47,26,straw);
    r(39,49,8,2,linen);r(41,52,4,6,ink);r(46,22,5,3,copper);
    arm(19,28,24,37,40,40,red,coral,copper);

    leg(68,42,63,61,-1,night,slate);leg(74,42,76,80,1,navy,zinc);
    p(ink,60,28,68,24,77,25,83,44,60,47);
    p(sea,63,28,71,26,77,27,80,42,63,45);p(cream,64,28,72,26,69,37);
    r(65,28,7,3,red);arm(76,28,82,33,88,26,teal,mint);
    face(69,18,-1,umber);brim(69,18,ink,copper);
    line(68,40,95,21,ink,4);line(68,40,95,21,brass,2);
    r(92,20,7,4,umber);r(95,18,2,8,gold);
    oval(67,42,10,10,ink);oval(67,42,9,9,brass);oval(67,42,7,7,cream);
    line(65,43,90,25,umber,2);line(65,43,90,25,tin);
    r(63,42,3,5,umber);r(87,26,4,3,straw);
    arm(61,28,57,35,66,40,sea,mint);
  }else{
    shadow(54,41);
    // A brass-bound plate camera on a spread wooden tripod. The dark cloth
    // hangs behind the bellows and the photographer holds the shutter bulb.
    leg(29,41,25,21,-1,night,slate);leg(36,41,39,39,1,slate,zinc);
    p(ink,27,29,39,24,46,31,39,39,40,48,25,51,29,40);
    p(navy,29,30,39,26,43,31,36,41,28,46);p(linen,35,27,41,26,39,37);
    r(36,29,6,3,wine);r(35,35,2,2,gold);r(33,39,2,2,gold);
    face(40,18,1,soot,true);r(39,21,4,2,ink);r(40,21,2,1,mint);
    r(34,11,11,9,ink);r(34,11,10,1,zinc);r(35,12,3,6,slate);
    r(34,17,11,2,cedar);r(30,19,19,2,black);
    arm(38,31,46,34,55,29,slate,tin);
    arm(29,31,31,40,40,42,navy,zinc);
    line(44,43,52,49,ink);line(52,49,62,28,ink);
    oval(44,43,3,3,wine);r(43,41,2,1,copper);
    for(const [x,a] of [[61,49],[68,70],[74,90]]){
      line(x,32,a,61,ink,4);line(x,32,a,61,cedar,3);line(x,32,a,61,copper);
      r(a-1,61,5,3,black);
    }
    r(54,31,27,5,ink);r(55,31,24,2,brass);
    p(night,45,24,54,17,63,19,58,34,51,40,49,31);
    p(slate,46,24,53,18,55,20,50,31);
    r(53,16,25,16,black);r(54,17,23,13,cedar);r(54,17,21,2,copper);
    for(let i=58;i<69;i+=3){r(i,19,2,11,ink);r(i,19,2,2,zinc);}
    r(69,17,9,14,clay);r(71,18,6,12,umber);
    r(74,20,12,9,ink);r(76,21,9,6,brass);r(77,21,6,2,gold);
    oval(86,24,4,6,ink);oval(86,24,3,5,gold);oval(86,24,2,4,night);r(85,21,2,2,mint);
    r(57,13,9,4,ink);r(58,14,7,2,brass);
  }
}
