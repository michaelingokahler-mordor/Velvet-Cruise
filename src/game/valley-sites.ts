import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

export type ValleySite = 'pump' | 'garage' | 'mill' | 'derrick' | 'mine';

const sizes = {pump:[208,136], garage:[208,92], mill:[216,132], derrick:[144,88], mine:[172,96]};
const cache = new Map<string,Spr>();

export function valleySite(kind:ValleySite, density:1|2):Spr {
  const key=kind+density;
  let sprite=cache.get(key);
  if(!sprite) {
    const [w,h]=sizes[kind], target=new FB(w*density,h*density);
    paint(new ScaledSurface(target,density),kind);
    sprite={w:target.w,h:target.h,data:target.data,density};
    sprite.mip=halve(sprite);
    sprite.mip.mip=halve(sprite.mip);
    cache.set(key,sprite);
  }
  return sprite;
}

const [black,ink,soot,umber,cedar,iron,rust,clay,copper,sand,cream]=[
  0x170f20,0x2a2031,0x443043,0x623936,0x855045,0x995145,0xb65a3c,0xcb7950,0xe29b60,0xeec086,0xffe6af,
].map(rgb);
const [night,slate,zinc,steel,silver,pearl]=[0x1d2634,0x3e4651,0x5d7076,0x89a1a0,0xb1c8b7,0xe1e0c1].map(rgb);
const lit=(hex:number)=>(rgb(hex)&0xfeffffff)>>>0;

function paint(fb:ScaledSurface,kind:ValleySite) {
  const {w,h,scale:d}=fb, u=1/d, floor=h-6;
  const r=(x:number,y:number,a:number,b:number,c:Col)=>fb.rect(x,y,a,b,c);
  const poly=(c:Col,...p:number[])=>fb.poly(p,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))*d));
    for(let i=0;i<=n;i++)r(Math.round((x+(a-x)*i/n)*d)/d,Math.round((y+(b-y)*i/n)*d)/d,t,t,c);
  }
  function disc(x:number,y:number,rad:number,c:Col) {
    for(let j=-rad;j<rad;j+=u) {
      const dx=Math.round(Math.sqrt(rad*rad-(j+u*.5)**2)*d)/d;
      r(x-dx,y+j,dx*2,u,c);
    }
  }
  function girder(x:number,y:number,a:number,b:number,t=4,wood=false) {
    line(x,y,a,b,ink,t);
    line(x,y,a,b,wood?cedar:slate,t-1);
    line(x,y,a,b,wood?copper:steel);
    if(t>=4)for(const [v,z] of [[x,y],[a,b]])r(v+1,z+1,1,1,sand);
  }
  function shale(x:number,y:number,span:number,rise:number) {
    const a=x+Math.floor(span*.26),b=x+Math.floor(span*.7);
    poly(soot,x,y,a,y-rise+2,b,y-rise,x+span,y-3,x+span-1,y);
    poly(cedar,x,y,a,y-rise+2,b,y-rise,b-2,y-4,a+2,y);
    line(a,y-rise+2,b-1,y-rise,clay);
  }
  // The cut edge of the salt pan is broken up at the ends. Keep the centre
  // on the bottom scan line even at the smallest mip level.
  poly(umber,1,floor,17,floor-7,w-22,floor-8,w-1,floor,w-13,floor+3,w*.72,h,w*.21,h,13,h-2);
  poly(soot,7,floor,33,floor-6,w-25,floor-7,w-8,floor,w-38,h-2,34,h-2);
  r(24,floor,w-44,2,ink);
  for(let i=0;i<17;i++) {
    const x=6+(i*31)%(w-22);
    r(x,h-1-(i*7%5),3+i%6,u,i%4===0?copper:cedar);
  }

  if(kind==='pump') {
    // Riveted elevated storage tank and its corroded ladder.
    for(const x of [142,180])girder(x,78,x,125,5);
    girder(142,80,181,119,3);
    girder(180,80,142,119,3);
    r(135,45,57,51,ink);
    for(const [x,a,c] of [[137,5,cedar],[142,6,rust],[148,18,clay],[166,9,copper],[175,10,iron],[185,5,umber]])
      r(x,46,a,47,c);
    for(const y of [51,70,89]) {
      r(134,y,59,3,soot);r(136,y,53,1,steel);
      for(let x=138;x<190;x+=7)r(x,y+1,u,u,cream);
    }
    for(const [x,y,t] of [[145,54,10],[153,54,3],[177,73,11],[180,73,4],[166,54,9],[170,73,5]])
      r(x,y,2,t,iron);
    // Old tide mark in the paint of the tank.
    r(143,60,33,5,sand);r(143,65,33,1,clay);
    for(const [x,y,t] of [[145,60,3],[149,63,2],[152,60,1],[165,63,4],[173,59,3]]) {
      r(x,y,2,t,iron);r(x+2,y,1,t+1,clay);
    }
    r(159,29,8,7,soot);
    poly(ink,132,46,161,33,168,33,195,46,195,49,132,49);
    poly(zinc,134,46,162,34,168,34,192,46);
    poly(steel,134,46,162,34,155,46);
    poly(slate,169,46,166,34,192,46);
    line(134,46,190,46,silver);
    r(157,27,12,4,ink);r(158,27,10,1,steel);
    for(const x of [177,185])r(x,44,2,81,ink);
    for(let j=49;j<124;j+=6)r(178,j,8,1,slate);
    r(177,44,u,81,silver);

    // Lattice wind pump with a sun-bleached tail and one missing sail.
    for(let j=0;j<4;j++) {
      const l=41-j*3,a=53+j*3,y=48+j*19;
      line(l,y,a+3,y+19,soot,2);line(a,y,l-3,y+19,soot,2);
      line(l,y,a,y,zinc,2);
    }
    girder(45,34,28,127,4);girder(49,34,66,127,4);
    r(34,63,29,4,soot);r(34,63,29,1,steel);
    r(47,35,2,88,umber);
    line(46,32,89,27,ink,3);
    poly(ink,73,28,97,14,100,35,78,34);
    poly(clay,76,28,96,16,98,33,80,32);
    poly(sand,78,28,96,17,96,22,82,30);
    line(93,20,95,32,iron,2);
    const xy=(a:number,n:number)=>[47+Math.cos(a)*n,33+Math.sin(a)*n];
    for(let j=0;j<15;j++) {
      const a=j*Math.PI*2/15+.05;
      const [x,y]=xy(a,28),[ax,ay]=xy(a+Math.PI*2/15,28);
      line(x,y,ax,ay,soot);
      if(j===5)continue;
      line(47,33,x,y,ink,1.5);
      poly(ink,...xy(a-.12,10),...xy(a-.13,30),...xy(a+.22,30),...xy(a+.07,10));
      poly(j%4===1?rust:steel,...xy(a-.07,11),...xy(a-.08,29),...xy(a+.18,29),...xy(a+.04,11));
      poly(j%4===1?copper:pearl,...xy(a-.07,11),...xy(a-.08,29),...xy(a+.01,29));
    }
    disc(47,33,6,ink);disc(47,33,4,rust);disc(46,32,2,sand);

    // Skewed corrugated roof, a boarded window and a door off its hinges.
    poly(ink,60,88,84,66,156,73,167,90,167,125,62,129);
    poly(cedar,63,89,84,70,103,88,103,126,63,128);
    r(102,88,62,36,zinc);
    for(let x=104;x<164;x+=4) {
      r(x,89,1,34,steel);r(x+1,93,1,30,slate);
      r(x,124-(x%11),2,x%11,cedar);
    }
    poly(soot,81,65,152,70,171,91,104,93);
    poly(iron,83,66,153,70,169,88,103,90);
    for(let i=0;i<14;i++){
      const x=85+5*i,y=66+Math.floor(i*.32);
      line(x,y,x+18,88-i*.14,i%4===2?rust:copper,2);
      line(x+2,y+2,x+19,88-i*.14,umber,u);
    }
    line(59,89,82,65,soot,4);line(82,65,104,89,soot,4);
    line(59,88,82,64,sand,2);line(82,64,104,88,copper,2);
    line(104,89,169,88,sand);
    // Torn edges in the remaining paint, and a dry gable vent.
    for(const x of [65,69,93,97,101]) {
      r(x,90,1,35,umber);r(x+1,91,u,22+x%9,iron);
    }
    for(const y of [76,79,82]){r(77,y,11,2,umber);r(78,y+1,9,1,ink);}
    r(68,88,28,3,soot);r(68,88,28,1,clay);
    r(72,91,20,36,ink);r(74,94,15,32,black);
    poly(iron,72,93,82,96,78,127,67,125);
    line(72,94,68,124,clay,2);
    for(const x of [75,78])line(x,96,x-4,124,umber,u);
    line(72,97,80,99,clay,2);line(70,119,77,121,umber,2);
    r(77,109,2,2,sand);
    r(114,95,28,19,soot);r(116,97,24,15,night);
    r(127,96,2,17,zinc);r(115,103,26,2,slate);
    line(112,109,141,96,umber,4);line(112,109,141,96,copper);
    line(113,99,141,108,cedar,3);line(113,99,141,108,clay);
    // Flanged delivery pipe, partly buried in the salt.
    for(const [x,y,a,b] of [[7,125,7,114],[7,114,14,107],[14,107,39,107],[39,107,47,114],[47,114,47,126]]) {
      line(x,y,a,b,ink,6);line(x,y,a,b,iron,4);line(x,y,a,b,clay,1);
    }
    for(const x of [17,32]){r(x,105,4,11,soot);r(x,106,2,8,steel);}
    r(24,101,4,7,soot);disc(26,99,6,iron);disc(26,99,4,ink);r(21,98,10,2,rust);r(25,94,2,10,rust);
    shale(21,133,19,7);shale(137,130,25,11);shale(156,132,17,7);shale(179,129,20,10);
    return;
  }

  if(kind==='garage') {
    // The closed bay is in the shade. Last light spills from the working bay.
    const pink=lit(0xff5578),mint=lit(0x71fff0),gold=lit(0xffb84f),bulb=lit(0xffedb5);
    const blue=rgb(0x315066),sea=rgb(0x4b827e),red=rgb(0xaf363c);
    poly(ink,14,32,31,20,172,20,197,36,197,80,175,85,14,85);
    poly(blue,164,29,195,36,195,79,164,84);
    for(let i=0;i<6;i++)line(171,43+6*i,194,44+6*i,slate);
    r(16,31,157,51,sand);r(17,35,155,4,iron);
    r(16,67,157,17,red);r(16,68,155,2,clay);
    r(23,39,47,45,ink);r(25,41,43,41,slate);
    for(let i=0;i<10;i++){
      r(26,42+i*4,42,3,zinc);
      r(26,42+i*4,42,u,i<3?zinc:steel);
    }
    for(const x of [30,42,54]){r(x,52,10,7,ink);r(x+1,53,8,4,blue);r(x+2,53,3,2,silver);}
    r(75,39,61,46,ink);r(78,43,55,40,umber);
    r(80,48,48,31,iron);r(80,54,46,22,soot);
    for(const y of [41,44,47]){r(77,y,57,3,steel);r(77,y+2,57,1,slate);}
    r(84,51,39,3,gold);r(86,51,35,2,bulb);
    for(let i=0;i<9;i++)r(83+5*i,55,2,4+i%5,i%2?copper:rust);
    // Hood up on a battered turquoise coupe.
    for(const x of [88,115]){r(x,73,7,9,black);r(x+2,75,1,6,zinc);}
    poly(ink,86,79,86,68,92,59,114,59,122,68,124,80);
    poly(steel,88,68,94,60,112,60,120,68);
    poly(night,90,68,95,62,111,62,118,68);
    r(87,68,35,10,sea);r(87,70,35,2,steel);
    r(95,71,18,6,ink);r(96,72,16,1,zinc);r(96,75,16,1,zinc);
    poly(blue,92,68,88,56,112,56,116,68);
    line(89,56,112,56,silver);line(92,66,114,66,night,2);
    for(const x of [89,117])disc(x+1,73,2,cream);
    r(86,77,37,2,silver);r(98,78,11,3,clay);
    poly(clay,81,81,129,81,146,87,68,87);
    r(89,81,32,2,umber);
    r(141,39,26,44,ink);r(143,41,22,39,sea);
    r(145,43,18,24,night);r(146,44,16,21,blue);
    poly(steel,146,44,156,44,146,60);r(145,55,18,2,slate);r(153,43,2,24,slate);
    r(158,69,5,2,sand);
    r(124,67,15,16,soot);r(125,68,13,13,red);r(122,66,18,2,steel);
    for(const y of [70,73,76])r(126,y,10,1,copper);
    // Thin luminous bands turn the corner of the stepped parapet.
    poly(ink,8,20,169,20,200,30,200,41,174,36,8,36);
    r(10,21,162,13,blue);r(10,21,162,2,steel);
    r(10,25,156,2,pink);r(10,30,162,2,mint);
    line(172,30,198,36,mint);line(172,25,198,32,red,2);
    r(24,16,44,4,ink);r(27,14,37,3,zinc);r(31,13,30,1,silver);
    // Cast enamel winged wheel, with a spanner illuminated in the centre.
    for(let i=0;i<3;i++){
      r(62+i*6,10+i*6,82-i*12,6,ink);
      r(64+i*6,11+i*6,78-i*12,3,i===2?copper:sand);
      r(64+i*6,11+i*6,78-i*12,1,bulb);
    }
    disc(103,19,18,ink);disc(103,19,16,pink);disc(103,19,14,red);disc(103,19,12,night);
    line(96,24,107,13,mint,4);disc(108,14,5,mint);
    poly(night,107,9,108,14,115,14,115,9);
    disc(97,26,3,mint);disc(97,26,1,night);
    for(let i=0;i<3;i++){
      const y=79-i*5;
      r(171,y,17,5,black);r(172,y,15,1,zinc);r(174,y+2,10,1,slate);
    }
    disc(191,79,8,black);disc(191,79,6,slate);disc(191,79,4,ink);disc(191,79,2,zinc);
    // A buzz of warm light at the workbench, chipped bricks below the glass.
    r(78,56,2,24,clay);r(81,58,1,19,copper);r(129,56,2,10,clay);
    for(const x of [17,23,136,166])r(x,80-x%8,4,1,iron);
    r(150,62,7,2,gold);r(148,58,11,1,mint);
    r(101,59,10,1,sea);r(92,58,5,1,steel);
    r(88,79,7,1,ink);r(113,79,7,1,ink);
    for(const x of [19,72,137,169]){r(x-1,36,4,4,soot);r(x,38,2,2,gold);}
    return;
  }

  if(kind==='mill') {
    // Cross-braced timber headhouse, with open sky beneath the loading bins.
    for(const x of [102,135,170,193]) {
      girder(x,44,x,123,6,true);
      r(x-2,118,11,8,soot);r(x-1,118,9,2,clay);
    }
    for(const [x,a] of [[103,135],[137,170],[171,194]]) {
      girder(x,83,a,116,3,true);girder(a,83,x,116,3,true);
    }
    for(const x of [109,145]){
      poly(ink,x,67,x+31,67,x+23,97,x+10,97);
      poly(rust,x+2,71,x+28,71,x+21,94,x+12,94);
      poly(umber,x+15,71,x+28,71,x+21,94,x+16,94);
      r(x+10,94,14,7,ink);r(x+11,96,12,2,steel);
    }
    girder(98,77,199,77,5,true);girder(99,68,198,68,5,true);
    poly(ink,99,36,128,15,181,15,199,37,199,66,99,66);
    poly(cedar,102,36,129,19,156,37,156,65,102,65);
    r(156,36,40,29,umber);
    for(let x=104;x<196;x+=4) {
      r(x,39,1,26,x<157?clay:cedar);
      r(x+1,39,u,26,soot);
    }
    for(const x of [111,131,164,180]) {
      r(x,39,12,15,ink);r(x+2,41,8,11,x<156?slate:black);
      r(x+5,40,1,13,cedar);r(x+1,46,10,1,cedar);
      r(x+1,40,4,2,x<156?sand:iron);
    }
    r(98,56,103,5,soot);r(99,56,100,2,copper);
    r(108,27,9,10,umber);r(123,26,12,8,ink);r(125,28,8,1,clay);r(125,31,8,1,clay);
    poly(soot,127,13,184,13,205,36,154,38);
    poly(zinc,128,14,183,14,203,34,154,35);
    for(let x=132;x<184;x+=6)line(x,15,x+19,33,slate,2);
    line(96,35,126,13,ink,4);line(126,13,154,35,ink,4);
    line(96,35,126,13,sand,2);line(126,13,154,35,copper,2);
    r(158,5,17,11,soot);r(160,6,11,9,iron);r(157,3,19,4,ink);r(157,3,19,1,steel);
    for(const x of [180,189])r(x,51,2,69,ink);
    for(let j=52;j<119;j+=5)r(181,j,9,1,clay);
    // Ore belt running from a low receiving hopper into the upper floor.
    const slope=(x:number)=>113-(x-12)*.62;
    for(const x of [48,78,105]) {
      const y=slope(x)+5;
      girder(x-8,122,x,y,4,true);girder(x+9,122,x,y,4,true);
      girder(x-4,(122+y)/2,x+4,(122+y)/2,3,true);
    }
    for(let x=16;x<120;x+=12) {
      const y=slope(x);
      line(x,y,x,y-14,soot,2);line(x,y+5,x+12,y-8,umber,2);
    }
    line(15,slope(15)-14,120,slope(120)-14,ink,2);
    line(15,slope(15)-14,120,slope(120)-14,copper);
    line(13,111,118,46,ink,8);line(13,112,118,47,cedar,5);
    line(13,113,118,48,clay,2);
    for(let i=0;i<13;i++)disc(18+i*8,113-i*5,2,ink);
    disc(122,50,8,ink);disc(122,50,6,iron);disc(122,50,3,soot);disc(122,50,1,sand);
    poly(ink,5,93,42,93,34,113,19,113);poly(rust,8,96,39,96,32,110,20,110);
    shale(8,94,17,7);shale(16,94,17,10);shale(25,94,13,6);
    line(6,94,41,94,sand,2);
    for(const [x,y] of [[39,96],[63,81],[83,69],[94,62]]) {
      poly(soot,x-3,y,x-1,y-4,x+2,y-5,x+5,y-3,x+4,y);
      line(x-1,y-4,x+2,y-5,clay);
    }
    for(const x of [14,33])girder(x,108,x,123,4,true);
    shale(5,128,23,10);shale(34,126,40,14);shale(130,125,34,10);shale(162,128,41,11);
    return;
  }

  if(kind==='derrick') {
    // Walking beam slopes towards the crank. The curved horsehead carries
    // the polished rod down to a separate wellhead at the left.
    r(37,76,96,7,soot);r(40,76,91,2,steel);
    r(44,72,78,5,ink);r(45,73,71,1,iron);
    for(const a of [42,79])girder(61,23,a,71,6);
    girder(50,53,73,53,4);
    line(51,55,72,72,slate,2);line(73,55,51,72,slate,2);
    r(53,21,21,7,ink);r(55,23,17,2,clay);
    // Motor, flywheel and gearbox.
    r(110,56,18,17,night);r(111,55,15,4,steel);
    for(let x=112;x<126;x+=3)r(x,59,1,9,zinc);
    disc(116,66,8,ink);disc(116,66,5,zinc);disc(116,66,3,soot);
    line(105,50,119,59,ink,2);line(102,74,119,72,ink,2);
    disc(95,60,17,ink);disc(95,60,15,iron);disc(95,60,12,slate);disc(95,60,9,night);
    for(let j=0;j<4;j++) {
      const t=j*Math.PI/2+.24;
      line(94,59,94+Math.cos(t)*12,59+Math.sin(t)*12,zinc,2);
    }
    line(87,68,103,50,rust,5);
    poly(ink,75,64,86,57,99,70,94,81,84,78,77,72);
    poly(clay,77,65,86,60,96,70,93,78,85,76,79,71);
    line(77,65,86,60,sand);
    disc(95,60,4,soot);disc(95,60,2,cream);
    girder(113,28,102,49,4);disc(104,51,3,ink);disc(104,51,1,silver);
    poly(ink,23,6,122,25,119,36,21,16);
    line(24,7,119,26,iron,6);line(24,7,120,26,copper,2);
    line(25,13,117,31,clay);disc(64,19,6,ink);disc(64,19,4,slate);disc(64,19,2,silver);
    // Cable bows around the painted nose.
    poly(ink,19,2,32,5,34,14,24,33,12,37,8,29,9,17,13,8);
    poly(rust,19,4,30,7,30,14,22,31,13,34,11,26,12,17);
    poly(clay,19,4,23,5,16,19,15,33,12,30,12,17);
    poly(umber,25,10,30,10,22,26,18,27);
    line(12,31,12,53,ink,2);line(16,33,16,53,soot);
    r(10,51,10,4,ink);r(13,54,3,21,slate);r(13,55,1,16,pearl);
    r(7,70,16,4,iron);r(9,74,11,7,ink);r(6,78,18,4,umber);
    r(20,66,13,3,soot);r(30,68,3,12,soot);r(18,64,4,10,ink);
    r(17,63,7,2,clay);r(18,60,5,2,rust);r(20,61,1,3,ink);
    for(const [x,y] of [[16,23],[21,14],[25,10],[75,20],[81,21],[85,22],[99,25]])r(x,y,2,1,copper);
    line(80,65,85,72,iron,2);line(84,63,90,72,copper);
    r(113,54,10,2,iron);r(113,53,10,1,copper);
    shale(19,84,20,7);shale(107,84,27,6);
    return;
  }

  // Closed adit. Irregular broken faces blend into the canyon, with warm
  // highlights on the ledges and a deep, unlit throat behind three frames.
  const [cut,rock,face,edge]=[0x49303e,0x68434c,0x875851,0xb27659].map(rgb);
  poly(cut,1,89,12,68,28,60,32,36,44,31,51,14,82,6,112,11,126,21,129,32,143,41,151,66,168,83,166,90,7,93);
  poly(rock,7,83,19,65,35,59,34,38,51,30,53,15,83,7,109,13,123,24,125,32,139,41,144,61,134,74,105,44,45,46,29,75);
  poly(face,52,15,82,6,102,10,81,13,76,21,48,29);
  poly(face,86,15,111,12,124,23,103,20,95,28,79,27);
  poly(face,28,62,34,37,44,33,39,48,44,53);
  poly(cedar,123,36,142,43,143,53,134,49,142,63,124,58);
  line(53,14,81,6,edge,2);line(110,12,124,22,edge);
  line(35,37,49,30,edge,2);line(125,33,141,42,edge);
  poly(cut,58,18,69,14,63,21,52,25);poly(cut,105,17,115,19,106,22,109,27,102,21);
  poly(black,40,87,46,37,61,27,110,27,127,42,132,88);
  for(const [x,y,a] of [[61,49,49],[54,41,63]]) {
    const c=x===61?ink:umber;
    r(x,y,a,5,c);r(x,y,5,87-y,c);r(x+a-5,y,5,87-y,c);
    line(x+3,y+13,x+15,y+2,c,3);line(x+a-6,y+13,x+a-17,y+2,c,3);
  }
  // Old sleepers and rails come out of the darkness.
  poly(soot,57,90,74,76,96,76,117,90);
  for(const [y,l] of [[78,70],[81,65],[85,59],[90,53]])r(l,y,172-l*2,2,umber);
  for(const [x,a] of [[62,78],[110,94]]){
    line(x,93,a,76,ink,3);line(x,93,a,76,zinc);
  }
  for(const x of [44,116]) {
    const lean=x<80?-4:4;
    line(x,35,x+lean,82,ink,11);line(x+1,36,x+lean+1,83,cedar,8);
    line(x+1,37,x+lean+1,83,clay,2);line(x+5,51,x+lean+5,76,umber);
    for(const y of [41,76]){r(x+lean/2,y,11,4,soot);r(x+1+lean/2,y,8,1,zinc);r(x+3,y+2,1,1,silver);}
  }
  girder(50,56,68,34,6,true);girder(118,56,99,34,6,true);
  r(36,26,99,12,ink);r(38,27,94,8,cedar);r(38,27,94,2,copper);
  r(49,31,22,1,umber);r(81,33,37,1,umber);r(77,30,19,u,clay);
  for(const x of [42,49,119,126]){r(x,29,3,4,soot);r(x,29,2,2,steel);}
  // Rusted bolts and a faded warning diamond by the entrance.
  poly(ink,42,50,53,60,42,71,31,60);
  poly(clay,42,52,51,60,42,69,33,60);
  poly(sand,42,53,50,60,42,68,34,60);
  r(41,56,2,6,umber);r(41,63,2,2,umber);
  for(const [x,y] of [[44,43],[46,46],[121,44],[124,66],[118,64],[125,48]])r(x,y,2,1,clay);
  poly(cut,20,66,33,61,24,72,17,75);
  poly(cut,130,54,140,57,144,63,139,62,134,66);
  line(130,53,141,56,edge);line(20,66,33,61,face);
  // A splintered barrier leaves a large black opening above the rubble.
  line(55,73,79,65,cedar,4);line(55,73,79,65,copper);
  line(91,70,118,74,iron,3);line(91,70,118,74,clay);
  line(67,63,70,79,umber,3);line(109,62,104,82,cedar,3);
  for(const [x,y,a,b] of [[4,89,37,22],[22,91,36,19],[38,92,26,10],[112,91,36,20],[134,90,30,25],[144,93,23,10],[101,94,18,7],[15,94,28,8]])
    shale(x,y,a,b);
  for(const [x,y,a,b] of [[7,91,11,5],[26,93,15,7],[37,93,10,8],[54,90,11,5],[120,90,13,6],[130,94,12,8],[150,92,12,6]]) {
    poly(cut,x,y,x+2,y-b,x+a-3,y-b+2,x+a,y);
    line(x+2,y-b,x+a-3,y-b+2,edge);
  }
}
