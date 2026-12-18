import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

export type SettlementKind = 'town' | 'home' | 'farm' | 'camp' | 'goods';
const cache = new Map<string,Spr>();

/** Each row has its own skyline. The recessed buildings sit a few pixels
 * higher on the yard. All positions are in the same 320 by 156 footprint. */
export function settlementArt(kind:SettlementKind,variant:number,density:1|2):Spr {
  const count=kind==='town'?8:4, index=((variant|0)%count+count)%count;
  const key=kind+index+density;
  let sprite=cache.get(key);
  if(!sprite){
    const target=new FB(320*density,156*density);
    paint(new ScaledSurface(target,density),kind,index);
    sprite={w:target.w,h:target.h,data:target.data,density};
    sprite.mip=halve(sprite);
    sprite.mip.mip=halve(sprite.mip);
    cache.set(key,sprite);
  }
  return sprite;
}

const [ink,plum,bark,oak,wood,clay,copper,straw,cream,red,wine,pine,leaf,mint,blue,slate,zinc,steel,olive,grass]=[
  0x221626,0x412138,0x582e34,0x793d34,0xa55d3f,0xcb794b,0xe89c58,0xf2bd79,0xffe6ba,
  0xc34638,0x842c36,0x1d4045,0x38766d,0x94bd98,0x263346,0x48536b,0x738294,0xabb9b8,0x555735,0x939348,
].map(rgb);
const [light,gold,flame]=[0xffed9b,0xffb837,0xf66826].map(v=>(rgb(v)&0xfeffffff)>>>0);
type Roof='peak'|'hip'|'barn'|'shed'|'square'|'arch'|'steps'|'loft';

function paint(f:ScaledSurface,kind:SettlementKind,v:number){
  const u=1/f.scale;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>f.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>f.poly(p,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1){
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))/u));
    for(let i=0;i<=n;i++)r(x+(a-x)*i/n,y+(b-y)*i/n,t,t,c);
  }
  function dot(x:number,y:number,radius:number,c:Col){
    for(let i=-radius;i<radius;i+=u){
      const w=Math.round(Math.sqrt(radius*radius-(i+u*.5)**2)/u)*u;
      r(x-w,y+i,2*w,u,c);
    }
  }
  function trim(x:number,y:number,w:number,c:Col){
    r(x,y,w,5,ink);r(x+1,y,w-2,3,c);r(x+1,y,w-2,1,cream);
  }
  function boards(x:number,y:number,w:number,h:number,c:Col,shade:Col){
    r(x,y,w,h,c);
    for(let j=1;j<h-3;j+=5){
      r(x,y+j,w,1,shade);r(x+(j*13)%(w-6),y+j+1,u,3,shade);
      r(x+1,y+j+1,w-2,u,c===leaf?mint:c===slate?zinc:c===wine?red:copper);
    }
  }
  function windowAt(x:number,y:number,w:number,h:number,on=true){
    r(x-1,y-2,w+2,h+4,ink);r(x,y,w,h,on?gold:slate);
    r(x,y,w,3,on?light:steel);r(x,y+h-4,w,4,on?flame:blue);
    poly(on?light:zinc,x,y,x+w*.75,y,x,y+h*.52);
    r(x+w/2-1,y,2,h,bark);r(x,y+h*.42,w,2,bark);
    r(x-2,y+h,w+4,2,straw);
  }
  function chimney(x:number,y:number,h:number){
    r(x,y,10,h,ink);r(x+1,y,6,h,oak);
    for(let j=4;j<h;j+=4)r(x+1,y+j,7,u,clay);
    trim(x-2,y,14,bark);
  }
  function door(x:number,y:number,c:Col){
    r(x,y-33,19,33,ink);r(x+2,y-31,15,31,c);windowAt(x+4,y-28,11,12,c!==wine);
    f.frame(x+4,y-11,11,9,bark);r(x+13,y-14,2,2,gold);trim(x-2,y-1,23,wood);
  }
  function lamp(x:number,y:number){
    r(x-1,y,2,6,ink);r(x-4,y+4,8,9,ink);r(x-3,y+5,6,6,gold);r(x-2,y+5,3,5,light);
  }
  function gallery(x:number,y:number,w:number,c:Col,awning=false){
    r(x,y,w,6,bark);
    for(const a of [x,x+w-5]){
      r(a,y,5,39,bark);r(a+1,y,2,37,c);
      line(a+1,y+11,a+(a===x?11:-8),y,c,2);
    }
    if(awning){
      for(let j=0;j<9;j++){
        const a=x+j*w/9,b=x-5+j*(w+10)/9;
        poly(j%2?cream:c,a,y-10,a+w/9+1,y-10,b+(w+10)/9+1,y+2,b,y+2);
        r(b,y,(w+10)/9+1,4,j%2?straw:c);
      }
    }else{
      for(let a=x+1;a<x+w-1;a+=6)r(a,y-10,2,11,c);
      r(x-2,y-11,w+4,2,straw);trim(x-4,y-2,w+8,wood);
    }
    lamp(x+10,y+3);
  }
  // Angled return wall, pitched or false front, weatherboards and shutters.
  function house(x:number,w:number,h:number,c:Col,roof:Roof,cover:Col,y=149){
    const top=y-h,end=x+w,m=x+(w>>1),d=Math.min(19,w>>2);
    const shade=c===leaf?pine:c===slate?blue:c===wine?plum:bark;
    const edge=c===straw?oak:c===slate?steel:c===leaf?mint:straw;
    const shop=roof==='square'||roof==='steps'||roof==='arch';
    if(roof==='hip'||roof==='peak'||roof==='loft')chimney(x+w*.72,top-29,29);
    poly(ink,end-2,top-9,end+d,top-1,end+d,y-5,end-2,y);
    for(let j=2;j<h-9;j+=5)line(end,top+j,end+d-2,top+j-3,shade,4);
    if(w>66)windowAt(end+4,y-29,8,14,false);
    r(x-2,top-1,w+2,h+2,ink);boards(x,top,w-2,h,c,shade);
    for(const a of [x,end-5]){r(a,top,4,h,shade);r(a,top,2,h,edge);}
    if(shop){
      if(roof==='arch'){
        dot(m,top-10,21,ink);dot(m,top-10,19,edge);dot(m,top-10,16,cover);
        for(let i=-3;i<=3;i++)line(m,top-10,m+i*4,top-23+Math.abs(i)*2,straw);
      }
      if(roof==='steps'){r(x+9,top-25,w-18,18,shade);trim(x+6,top-27,w-12,edge);}
      r(x,top,w-2,12,c);
      r(x-2,top-14,w+4,16,ink);r(x,top-12,w,12,cover);
      for(const a of [x+3,end-7])r(a,top-13,4,14,edge);
      for(let a=x+12;a<end-10;a+=7)r(a,top-10,3,6,straw);
      trim(x-4,top-16,w+8,cover);
    }else if(roof==='hip'||roof==='loft'){
      const ht=roof==='hip'?18:28;
      poly(ink,x-6,top,x+8,top-ht,end+3,top-ht,end+d+3,top);
      poly(cover,x-3,top-2,x+10,top-ht+2,end,top-ht+2,end+d,top-2);
      for(let j=4;j<ht;j+=4)r(x+11-j*.52,top-ht+j,w-11+j,1,shade);
      if(roof==='loft')for(const a of [m-22,m+8]){
        windowAt(a,top-17,13,16);
        poly(bark,a-5,top-16,a+6,top-26,a+18,top-16);
        line(a-5,top-17,a+6,top-27,cream,2);line(a+6,top-27,a+17,top-17,cream,2);
      }
    }else if(roof==='shed'){
      poly(cover,x-5,top-16,end+d,top-2,end+d,top+2,x-5,top+2);
      line(x-5,top-16,end+d,top-2,edge,2);
    }else{
      const ht=roof==='peak'?27:33;
      poly(cover,m,top-ht,m+d,top-ht,end+d+2,top,end,top);
      poly(shade,x-3,top,m,top-ht,end+3,top);
      for(const a of [x-5,end+2]){
        const b=roof==='barn'?(m+a*2)/3:m,j=top-ht+(roof==='barn'?10:0);
        if(roof==='barn')poly(shade,a,top,b,j,m,top-ht,m,top);
        line(a,top,b,j,ink,4);line(b,j,m,top-ht,ink,4);line(a,top,b,j,edge,2);line(b,j,m,top-ht,edge,2);
      }
      windowAt(m-6,top-15,13,13,roof==='peak');
    }
    trim(x-5,top,w+d+7,cover);
    if(h>=71&&roof!=='barn'){
      const n=w>=83?3:2;
      for(let j=0;j<n;j++)windowAt(x+((j+.5)*w/n)-7,top+11,14,18,(j+x)%3!==0);
    }
    if(roof==='barn'||roof==='shed'){
      r(x+6,y-35,w-14,35,ink);
      for(const a of [x+6,m+2]){
        const span=(w>>1)-9;
        r(a,y-34,span,33,shade);
        for(let k=3;k<span;k+=5)r(a+k,y-33,1,30,c);
        line(a,y-33,a+span-2,y-3,edge,2);line(a+span-2,y-33,a,y-3,edge,2);
      }
    }else{
      const offset=w>=84&&roof!=='loft'?(x%2===0?-1:1):0;
      door(offset<0?x+9:offset>0?end-29:m-10,y,c===straw?wine:oak);
      if(offset){
        const left=offset<0?x+36:x+10,width=w-46;
        windowAt(left,y-29,width,20);
        for(let j=1;j<4;j++)r(left+j*width/4,y-29,2,20,oak);
        for(let j=4;j<width-3;j+=6)r(left+j,y-14-j%5,3,5+j%5,shade);
      }else if(w>57)for(const a of [x+7,end-21])windowAt(a,y-29,13,19,(a+v)%5!==0);
    }
    if(roof==='barn')trim(x+4,y-39,w-9,wood);
    else if(h>60||shop)gallery(x,y-37,w-2,shop?cover:edge,shop&&roof!=='steps');
    else if(roof!=='shed')trim(x+2,y-38,w-5,cover);
    trim(x-4,y,w+5,wood);
  }

  function wheel(x:number,y:number,n=12){
    dot(x,y,n,ink);dot(x,y,n-2,copper);dot(x,y,n-3,bark);
    for(let i=0;i<8;i++)line(x,y,x+(n-2)*Math.cos(i*Math.PI/4),y+(n-2)*Math.sin(i*Math.PI/4),clay,1.5);
    dot(x,y,3,steel);dot(x,y,1,ink);
  }
  function trough(x:number){
    for(const a of [x+6,x+37])r(a,144,5,10,bark);
    poly(bark,x,132,x+50,132,x+46,148,x+4,148);
    r(x+3,134,44,4,pine);r(x+6,135,28,2,steel);r(x+4,139,41,6,wood);
    for(const a of [x+8,x+39])r(a,138,3,9,slate);
  }
  function tree(x:number,y=150,n=55){
    r(x-3,y-n,7,n,bark);r(x-2,y-n,2,n,wood);
    for(const dir of [-1,1])line(x,y-21,x+dir*15,y-n,bark,3);
    const narrow=(x+v)%3===1;
    for(const [a,b,size] of narrow?[[-5,7,14],[6,1,13],[1,-10,14],[0,-19,10]]:[[-13,5,16],[13,7,17],[2,-10,20],[0,8,13]]){
      const j=y-n+b;
      dot(x+a,j,size,pine);dot(x+a-1,j-3,size-2,narrow?leaf:olive);
      for(let k=0;k<10;k++){
        const bough=x+a-7+k*7%15,height=j-10+(k*3+x)%11;
        dot(bough,height,3+k%3,narrow?olive:grass);r(bough-2,height-3,3,u,copper);
      }
    }
  }
  function posts(x:number,w:number){
    for(const i of [134,144]){r(x,i,w,4,oak);r(x,i,w,1,straw);}
    for(let a=x;a<=x+w;a+=19){r(a,130,5,23,bark);r(a,130,2,21,clay);r(a,129,5,2,copper);}
  }
  function box(x:number,y=135,w=22){
    boards(x,y,w,17,wood,bark);f.frame(x,y,w,17,bark);line(x+1,y+14,x+w-3,y+1,copper,2);
  }
  function wagon(x:number,canvas=false){
    if(canvas){
      poly(cream,x+3,134,x+5,112,x+12,105,x+48,105,x+56,113,x+56,134);
      for(let i=0;i<3;i++)line(x+12+i*11,106,x+7+i*11,129,copper,2);
      dot(x+48,116,8,oak);r(x+40,116,16,13,bark);
    }
    boards(x,127,59,15,wood,bark);trim(x-2,125,62,clay);
    line(x+54,139,x+78,144,oak,3);wheel(x+12,141,13);wheel(x+49,143,10);
  }
  function tent(x:number,y:number,w:number,c:Col){
    const m=x+w*.39,h=w*.68,a=y-h;
    line(m-5,a-6,x+w*.75,y,bark,2);line(m+5,a-6,x+4,y,bark,2);
    poly(oak,m,a,m+w*.29,a+2,x+w,y-4,x+w*.78,y);
    poly(c,x,y,m,a,x+w*.78,y);
    line(m,a,m+w*.29,a+2,straw,2);
    line(m+w*.16,a+2,x+w*.89,y-4,wood);
    poly(ink,m-w*.14,y,m,a+h*.24,m+w*.18,y);
    line(m,a+h*.22,m+w*.19,y-3,straw,2);
    // Ropes and stakes extend beyond both edges of the canvas.
    line(m,a,x-7,y,oak);line(m+w*.28,a+2,x+w+6,y-2,oak);
    r(x-7,y-3,2,4,bark);r(x+w+5,y-5,2,4,bark);
    lamp(m-1,y-Math.min(23,h*.55));
  }
  function fire(x:number){
    for(let i=0;i<4;i++)dot(x-11+i*7,149-i%2*3,5,slate);
    poly(flame,x-11,147,x-8,134,x-3,140,x,124,x+4,138,x+11,133,x+9,147);
    poly(light,x-7,147,x,134,x+6,147);
    line(x-18,151,x,114,bark,2);line(x,114,x+17,151,bark,2);r(x-5,133,12,6,ink);r(x,116,1,18,ink);
  }
  function tower(x:number,y:number){
    for(const a of [x,x+32]){r(a,y,5,149-y,bark);r(a,y,2,144-y,clay);}
    for(let j=y+34;j<137;j+=31){
      line(x,j,x+33,j+24,oak,3);line(x+33,j,x,j+24,bark,3);
    }
    poly(ink,x-9,y,x+18,y-16,x+45,y);
    boards(x-4,y,44,34,oak,bark);
    for(let a=0;a<9;a++)r(x-4+a*5,y,2,34,a<5?clay:wood);
    for(let j=3;j<=33;j+=13)trim(x-6,y+j,48,slate);
    r(x+38,y+12,10,5,zinc);r(x+45,y+12,4,24,slate);
  }
  // An uneven strip of packed earth ties the recessed foundations together.
  poly(bark,2,153,19,144,100,141,153,145,283,140,317,153,307,155,28,156);
  r(58,153,204,3,oak);
  if(kind==='town')switch(v){
    case 0:
      house(128,70,53,wood,'shed',slate,145);house(12,107,94,wine,'arch',pine);
      house(204,88,77,leaf,'loft',slate);wagon(128);break;
    case 1:
      tree(95,144,73);house(15,61,55,clay,'peak',wine);
      house(108,96,109,slate,'steps',wine);house(218,72,65,straw,'hip',oak);
      trough(52);wheel(206,139);break;
    case 2:
      house(167,52,54,wood,'barn',slate,144);house(80,84,86,straw,'square',red);
      house(10,64,69,leaf,'peak',pine);house(222,69,91,wine,'loft',blue);
      posts(160,63);box(186);break;
    case 3:
      house(37,103,64,clay,'hip',wine,142);house(159,72,97,leaf,'arch',bark);
      house(240,55,47,red,'shed',oak);tree(37);wagon(65,true);break;
    case 4:
      house(11,68,102,slate,'peak',blue);house(91,74,78,wine,'steps',pine);
      house(201,91,53,wood,'barn',plum);posts(146,65);wheel(176,140);box(249);break;
    case 5:
      house(93,92,55,leaf,'hip',slate,144);house(10,68,86,straw,'loft',wine);
      house(189,102,103,oak,'square',leaf);box(88);box(110);box(98,118);break;
    case 6:
      house(19,122,89,wood,'steps',blue);tree(177,149,62);house(204,85,91,straw,'arch',wine);
      posts(119,87);trough(147);wheel(39,138);break;
    case 7:
      house(73,61,86,red,'hip',plum,144);house(12,56,53,wood,'shed',slate);
      house(141,77,57,slate,'peak',wine);house(226,66,79,leaf,'square',bark);
      wagon(43);box(204);break;
  }
  if(kind==='home')switch(v){
    case 0:
      tree(268,145,75);house(32,86,54,leaf,'peak',slate);house(164,81,69,wood,'loft',wine);
      posts(96,90);trough(116);
      for(const x of [105,171])r(x,76,3,69,oak);
      line(106,82,139,89,bark,2);line(139,89,172,82,bark,2);
      for(const [x,y,c] of [[111,84,cream],[131,88,red],[151,85,steel]]){
        r(x,y,15,20,c);r(x+1,y-3,2,5,bark);r(x+12,y-3,2,5,bark);
      }
      break;
    case 1:
      house(68,69,52,wood,'shed',bark,145);house(134,100,95,wine,'loft',slate);
      tree(38);tree(259,150,46);posts(9,113);wheel(97,139);break;
    case 2:
      house(14,79,66,straw,'hip',wine);house(117,69,51,oak,'peak',blue);
      house(225,67,61,leaf,'peak',slate);posts(179,61);box(198);break;
    case 3:
      tree(128,142,89);house(22,80,74,slate,'peak',oak);house(174,100,53,clay,'hip',pine);
      posts(93,92);wagon(116);break;
  }
  if(kind==='farm'){
    switch(v){
      case 0:
        tree(35);house(48,89,54,straw,'peak',wine);house(195,94,77,wine,'barn',slate);
        posts(128,82);trough(136);break;
      case 1:
        tower(43,39);tree(259);house(104,124,61,wood,'loft',slate);
        posts(11,101);trough(44);wagon(209);break;
      case 2:
        house(10,85,65,oak,'barn',bark);tree(141,147,73);house(191,88,61,leaf,'hip',wine);
        posts(96,98);trough(142);wheel(39,139);break;
      case 3:
        tree(46,145,82);tree(98);house(122,103,84,clay,'peak',slate);house(234,59,45,wood,'shed',oak);
        posts(21,130);trough(67);box(242);break;
    }
  }
  if(kind==='camp')switch(v){
    case 0:
      house(11,60,49,wood,'shed',slate);box(56);
      tent(110,147,63,straw);fire(204);tent(237,151,66,cream);break;
    case 1:
      tree(30);tent(69,151,65,cream);fire(170);
      house(201,90,58,oak,'peak',plum);wheel(278,141);break;
    case 2:
      tower(14,49);box(18);wheel(44,142,10);
      tent(81,150,54,copper);fire(165);
      tent(198,146,45,straw);tent(263,151,45,cream);break;
    case 3:
      tent(14,150,68,cream);house(106,64,50,clay,'hip',slate,142);
      fire(211);house(240,58,50,wood,'shed',bark);box(109);box(275);break;
  }

  if(kind==='goods')switch(v){
    case 0:
      house(15,86,61,leaf,'hip',slate);house(119,167,84,wood,'barn',wine);
      for(const x of [133,169,205,241])windowAt(x,79,22,17);
      box(117);box(140);box(127,118);wagon(209);break;
    case 1:
      // Raised grain elevator, two covered spouts and a weigh office.
      house(109,83,110,clay,'peak',blue);
      for(const a of [103,197]){
        const end=a<150?33:272;
        line(a,44,end,102,ink,8);line(a,44,end,102,steel,4);
      }
      house(14,79,56,wine,'barn',slate);house(206,87,55,wood,'hip',pine);
      for(let x=112;x<191;x+=12)r(x,48,3,101,bark);
      windowAt(130,53,40,17);trim(104,76,96,wood);
      r(126,108,49,41,ink);box(128);box(154);box(137,118);wheel(197,141);break;
    case 2:
      // Engine house with the front of a locomotive in the open bay.
      // Timber rack in the space beside the shed. The working water tank
      // stands up the line at the tender and has its own perspective.
      for(let j=0;j<7;j++){
        const x=10+j%2*4,y=139-j*6;
        r(x,y,72,8,ink);r(x+1,y+1,60,5,oak);r(x+1,y+1,60,1,clay);
        r(x+63,y+1,7,5,wood);
      }
      for(const x of [23,59]){r(x,102,4,43,slate);r(x,102,1,41,zinc);}
      house(99,177,76,wine,'barn',slate);
      for(const a of [108,165,222]){
        r(a,84,48,65,ink);windowAt(a+4,87,40,13);
        for(const x of [a+3,a+41])r(x,103,4,43,oak);
        for(const j of [9,37])line(a+j,143,a+j+(j<20?-8:8),153,zinc,2);
      }
      r(128,97,8,19,slate);trim(125,96,14,blue);
      dot(132,125,18,zinc);dot(132,125,15,blue);dot(132,122,6,oak);dot(132,122,4,light);
      r(111,139,43,6,red);for(let i=0;i<8;i++)r(115+i*5,145,3,6,slate);
      box(64);break;
    case 3:
      // Timber loading dock and derrick with a slung crate.
      house(12,104,75,slate,'square',wine);house(245,53,53,wood,'shed',bark);
      r(145,48,8,101,bark);r(147,50,3,93,clay);
      line(150,103,216,54,ink,7);line(149,103,216,54,copper,4);
      line(149,48,218,55,ink,2);line(150,51,179,84,bark,3);
      dot(218,57,6,slate);dot(218,57,3,steel);r(217,60,2,34,bark);
      line(218,92,204,102,ink);line(218,92,231,102,ink);box(202,102,30);
      wagon(136);box(265);box(100);break;
  }
}
