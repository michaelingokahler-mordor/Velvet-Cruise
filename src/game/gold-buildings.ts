import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { drawText } from '../core/font';

export type GoldBuilding = 'saloon' | 'post' | 'sheriff' | 'bank' | 'hotel' | 'smith' | 'store' | 'stable' | 'station';
export type SideStreet = 'laundry' | 'barber' | 'bakery' | 'print' | 'saddle' | 'photo' | 'chapel' | 'yard';

const fronts = {
  saloon: [160, saloon], post: [116, post], sheriff: [136, sheriff],
  bank: [144, bank], hotel: [192, hotel], smith: [124, smith],
  store: [124, store], stable: [132, stable], station: [144, station],
} as const;
const streets = {
  laundry: [112, laundry], barber: [124, barber], bakery: [116, bakery], print: [128, print],
  saddle: [112, saddle], photo: [128, photo], chapel: [164, chapel], yard: [108, yard],
} as const;
const cache = new Map<string,Spr>();

/** Street façades, seen from the road. Keep the signs facing the driver. */
export function goldBuilding(kind:GoldBuilding,density:1|2):Spr {
  return building(kind,density,192,fronts[kind]);
}

/** Lower, more closely built rows behind Main Street. */
export function goldSideStreet(kind:SideStreet,density:1|2):Spr {
  return building(kind,density,272,streets[kind]);
}

function building(kind:GoldBuilding|SideStreet,density:1|2,width:number,[height,draw]:readonly[number,(p:Pens)=>void]):Spr {
  const key=kind+density;
  let sprite=cache.get(key);
  if(!sprite) {
    const target=new FB(width*density,height*density);
    draw(pens(new ScaledSurface(target,density)));
    sprite={w:target.w,h:target.h,data:target.data,density};
    sprite.mip=halve(sprite);
    sprite.mip.mip=halve(sprite.mip);
    cache.set(key,sprite);
  }
  return sprite;
}

const [black,ink,soot,umber,oak,cedar,clay,copper,wheat,ivory]=[
  0x170f20,0x2d1d2b,0x453042,0x603333,0x814237,0x9b5942,0xbc714a,0xe29b60,0xf1c287,0xffe6b6,
].map(rgb);
const [night,slate,zinc,steel,pearl]=[0x202332,0x414459,0x657283,0x9cb1b2,0xe9e3ca].map(rgb);
const [garnet,wine,red,vermilion,navy,lagoon,viridian,sage]=[
  0x511f30,0x892c36,0xc14036,0xee6b42,0x20363c,0x275754,0x408475,0x8db69a,
].map(rgb);
const [fire,amber,honey,bulb]=[0xe65a27,0xff9a32,0xffcd5a,0xfff0ac].map(c=>(rgb(c)&0xfeffffff)>>>0);

// The same materials run down the block. Each painter lays out its own roof,
// openings, signage, porch and shop fittings in logical pixels.
function pens(fb:ScaledSurface) {
  const d=fb.scale,u=1/d;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>fb.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>fb.poly(p,c);
  const frame=(x:number,y:number,w:number,h:number,c:Col)=>fb.frame(x,y,w,h,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))*d));
    for(let i=0;i<=n;i++)r(Math.round((x+(a-x)*i/n)*d)/d,Math.round((y+(b-y)*i/n)*d)/d,t,t,c);
  }
  function disc(x:number,y:number,rad:number,c:Col) {
    for(let j=-rad;j<rad;j+=u){
      const dx=Math.round(Math.sqrt(rad*rad-(j+u*.5)**2)*d)/d;
      r(x-dx,y+j,dx*2,u,c);
    }
  }
  function diamond(x:number,y:number,s:number,c:Col) {
    poly(c,x-s,y,x,y-s,x+s,y,x,y+s);
  }
  function star(x:number,y:number,s:number,c:Col,n=5) {
    const p=[];
    for(let i=0;i<n*2;i++){
      const a=i*Math.PI/n-Math.PI/2,rad=i%2?s*.47:s;
      p.push(x+Math.cos(a)*rad,y+Math.sin(a)*rad);
    }
    fb.poly(p,c);
  }
  function text(s:string,cx:number,y:number,k:number,c:Col,shadow=ink) {
    drawText(fb,s,cx+1,y+2,shadow,{align:'center',scale:k});
    drawText(fb,s,cx,y,c,{align:'center',scale:k});
  }
  function clap(x:number,y:number,w:number,h:number,c:Col,shade:Col,glint:Col) {
    r(x,y,w,h,c);
    for(let j=0;j<h-3;j+=5){
      r(x,y+j,w,1,shade);r(x,y+j+1,w,u,glint);
      const seam=(j*7+13)%w;
      r(x+seam,y+j+1,u,3,shade);
      if(d===2&&seam<w-12)r(x+seam+2,y+j+2,7,u,glint);
    }
  }
  function boards(x:number,y:number,w:number,h:number,c:Col,shade:Col,glint:Col) {
    r(x,y,w,h,c);
    for(let j=0;j<w-2;j+=6) {
      r(x+j,y,1,h,shade);r(x+j+1,y,u,h,glint);
      const knot=(j*13+3)%(h-4);
      r(x+j+2,y+knot,u,3,shade);
    }
  }
  function trim(x:number,y:number,w:number,h:number,c:Col,glint:Col) {
    r(x,y,w,h,ink);r(x+1,y,w-2,h-2,c);r(x+1,y,w-2,1,glint);
  }
  // Strongest light is just under the transom. Leave silhouettes of the
  // sill and curtain dark so distant windows retain their shape in the mips.
  function glass(x:number,y:number,w:number,h:number,warm=true) {
    r(x,y,w,h,warm?amber:slate);
    r(x,y,w,h*.4,warm?honey:zinc);
    r(x,y,w,2,warm?bulb:steel);
    r(x,y+h-4,w,4,warm?fire:night);
    poly(warm?bulb:steel,x,y+1,x+w*.58,y+1,x,y+h*.54);
    r(x+w-2,y+2,1,h-4,warm?copper:slate);
  }
  function sash(x:number,y:number,w:number,h:number,trimColor:Col,warm=true) {
    r(x-1,y-1,w+2,h+3,ink);r(x,y,w,h,trimColor);
    r(x+2,y+2,w-4,h-4,black);glass(x+3,y+3,w-6,h-6,warm);
    r(x+w/2-1,y+2,2,h-4,umber);
    r(x+2,y+h*.46,w-4,2,umber);
    r(x-2,y+h,w+4,2,trimColor);r(x-2,y+h+2,w+4,1,ink);
  }
  function lamp(cx:number,y:number) {
    r(cx-1,y,2,5,ink);
    poly(black,cx-5,y+5,cx,y+1,cx+5,y+5,cx+3,y+14,cx-3,y+14);
    r(cx-3,y+5,6,6,amber);r(cx-2,y+5,4,5,bulb);
    r(cx-4,y+11,8,2,umber);r(cx-1,y+13,2,2,black);
  }
  function deck(x:number,y:number,w:number) {
    const h=fb.h;
    poly(ink,x+5,y-3,x+w-6,y-3,x+w,y+1,x+w-1,h,x,h,x,y+1);
    poly(clay,x+6,y-3,x+w-7,y-3,x+w-1,y+1,x+1,y+1);
    for(let j=8;j<w-4;j+=9)line(x+j,y-3,x+j+(j-w/2)*.035,y,umber,u);
    r(x+1,y+1,w-2,2,copper);
    for(let i=x+3;i<x+w-9;i+=25){r(i,y+3,6,h-y-3,umber);r(i+1,y+3,1,2,cedar);}
  }
  function crate(x:number,y:number,w:number,h:number) {
    boards(x,y,w,h,cedar,umber,copper);
    frame(x,y,w,h,ink);frame(x+1,y+1,w-2,h-2,clay);
    line(x+2,y+h-4,x+w-4,y+2,umber,2);line(x+2,y+h-4,x+w-4,y+2,wheat);
    r(x+1,y,w-2,1,wheat);
  }
  return {r,poly,line,frame,disc,star,diamond,text,clap,boards,trim,glass,sash,lamp,deck,crate,u};
}
type Pens = ReturnType<typeof pens>;

function saloon(p:Pens) {
  const {r,line,poly,disc,diamond,text,clap,trim,sash,lamp,deck,u}=p;
  // A scalloped crimson false front with a sunburst and brass finials.
  poly(ink,153,25,181,40,181,148,151,154);
  for(let j=0;j<17;j++)line(158,46+j*6,180,51+j*5.7,garnet,4);
  r(16,23,148,128,ink);clap(19,31,142,117,wine,garnet,red);
  for(const x of [19,150]) {
    r(x,14,10,75,umber);r(x+2,17,5,68,clay);
    r(x-2,15,14,5,ink);r(x-1,15,12,2,wheat);disc(x+5,11,5,ink);disc(x+5,11,3,copper);
  }
  r(25,18,16,10,garnet);r(143,18,9,10,garnet);
  for(let x=28;x<151;x+=u) {
    const t=Math.abs(x-89)/61;
    const y=Math.round(crest(t)/u)*u;
    r(x,y,u,32-y,ink);r(x,y+2,u,32-y,wine);r(x,y+3,u,2,wheat);r(x,y+6,u,1,red);
  }
  function crest(t:number){return 1+17*Math.min(1,1.3*t)**2-3*Math.max(0,5*t-4);}
  for(let j=-4;j<=4;j++)line(89,22,89+j*4,11+Math.abs(j)*1.8,copper,1);
  disc(89,22,8,garnet);disc(89,22,6,wheat);
  r(29,20,121,30,ink);r(31,21,117,26,garnet);
  r(32,21,115,1,wheat);r(32,46,115,1,copper);text('SALOON',89,23,3,ivory,black);
  for(const x of [23,155])diamond(x,35,4,wheat);
  trim(11,49,157,6,clay,wheat);
  for(const x of [33,60,101,128]){
    sash(x,57,18,26,wheat,x!==101);
    r(x-2,55,22,3,garnet);r(x-1,55,20,1,copper);
  }
  // Covered upper gallery and carved rail.
  for(const x of [15,52,124,159]){
    r(x,53,5,38,umber);r(x,54,3,36,wheat);r(x,54,1,36,ivory);
    poly(copper,x,54,x+11,54,x+3,63);
  }
  for(let x=20;x<160;x+=7) {
    r(x,77,2,12,clay);diamond(x+1,82,3,wheat);r(x,78,1,9,ivory);
  }
  trim(12,75,154,4,copper,ivory);trim(10,87,160,8,garnet,wheat);r(12,90,156,2,red);
  poly(ink,19,95,162,95,162,104,19,99);
  // Velvet drapes and bottle silhouettes in both downstairs windows.
  for(const x of [27,110]){
    sash(x,104,42,32,copper);
    for(const dir of [-1,1]){
      const a=x+(dir<0?3:39);
      poly(wine,a,107,a-dir*12,107,a-dir*5,121,a-dir*8,133,a,133);
      r(a-(dir>0?5:0),119,5,2,wheat);
    }
    for(const [i,t] of [[12,5],[17,8],[25,6],[29,4]]){
      r(x+i,133-t,3,t,ink);r(x+i+1,131-t,1,3,umber);
    }
    r(x+3,133,36,2,umber);
  }
  r(72,101,35,49,black);r(74,103,31,7,amber);r(74,104,31,3,honey);
  for(const i of [80,88,96])r(i,101,2,10,oak);
  for(const x of [74,90]){
    const a=x===74?x:x+14,dir=x===74?1:-1;
    poly(cedar,a,114,a+dir*6,114,a+dir*14,119,a+dir*14,139,a,139);
    line(a,114,a+dir*14,119,wheat,2);
    for(let j=0;j<5;j++)r(x+2,122+j*3,11,1,umber);
    r(x,136,14,2,copper);
  }
  for(const x of [15,68,106,158]){
    r(x,95,6,58,ink);r(x+1,96,4,53,clay);r(x+1,97,2,51,wheat);
    for(const y of [98,135,145])trim(x-2,y,10,4,cedar,copper);
    for(const dir of [-1,1])line(x+2,108,x+dir*9,96,copper,2);
  }
  lamp(60,94);lamp(121,94);
  deck(8,153,171);
  for(const x of [22,121]) {
    for(let i=0;i<6;i++)r(x+i*7,138,3,13,cedar);
    trim(x-3,136,46,4,cedar,wheat);
  }
  trim(64,154,51,5,oak,wheat);
}

function post(p:Pens) {
  const {r,line,poly,disc,text,clap,sash,trim,deck,crate,u}=p;
  // Half a telegraph crossarm breaks the low silhouette on the freight side.
  r(160,6,6,98,ink);r(161,6,3,95,cedar);
  for(const y of [10,21]){
    trim(145,y,36,4,cedar,copper);
    for(const x of [148,154,170,176]){r(x,y-4,2,5,ink);r(x-1,y-4,4,2,sage);}
  }
  line(147,10,110,18,ink);line(110,18,72,17,ink);
  line(154,21,120,26,soot);
  // A low sun-yellow clapboard office and its projecting sorting window.
  poly(ink,10,48,30,29,159,29,178,48,178,105,14,109);
  clap(15,48,156,56,copper,cedar,wheat);
  r(15,49,156,8,oak);r(15,95,156,11,lagoon);
  poly(navy,5,49,29,24,151,24,183,49);
  poly(viridian,12,46,31,26,148,26,174,46);
  for(let i=0;i<13;i++)line(31+i*10,26,12+i*13,46,lagoon,2);
  trim(5,46,177,6,lagoon,sage);
  r(50,14,88,31,ink);r(52,15,84,28,lagoon);r(54,17,80,24,navy);
  trim(46,10,96,7,viridian,ivory);
  for(const x of [49,132]){r(x,18,6,27,sage);r(x+1,19,1,25,ivory);}
  text('POST',94,19,3,ivory);
  // Split door with a brass mail slot, and a hanging enamel envelope.
  r(77,59,32,49,ink);r(80,61,26,46,lagoon);
  sash(82,62,22,22,sage);r(84,90,18,4,black);r(84,89,18,2,wheat);
  disc(102,97,2,copper);
  sash(28,60,37,29,ivory);sash(120,60,39,29,ivory,false);
  r(121,87,38,4,navy);r(123,87,34,2,copper);
  for(const x of [17,69,111,164]){
    r(x,52,5,56,navy);r(x,52,3,54,sage);r(x,54,1,47,ivory);
    line(x+2,61,x+10,52,lagoon,2);r(x-1,102,7,5,ink);
  }
  r(1,47,29,3,ink);
  for(const x of [5,23])r(x,49,1,10,ink);
  r(1,56,26,18,navy);r(3,58,22,14,ivory);
  line(3,70,12,63,clay);line(14,63,24,70,clay);
  line(3,58,13,66,oak,2);line(13,66,23,58,oak,2);disc(14,66,2,red);
  // Mailbox, cord-bound parcels and dispatch bags.
  r(42,91,5,15,ink);r(35,86,20,13,wine);r(37,84,16,3,red);
  r(37,87,15,2,ink);r(38,91,8,4,wheat);r(50,86,2,10,red);
  deck(9,109,178);
  crate(139,91,22,16);crate(158,97,18,13);
  for(const x of [121,129]){
    poly(umber,x,107,x+2,96,x+6,91,x+10,97,x+12,107);
    poly(wheat,x+1,105,x+3,96,x+7,93,x+9,104);
    r(x+4,91,5,2,cedar);r(x+5,95,u,8,copper);
  }
  r(144,83,12,8,clay);r(144,84,12,2,wheat);r(149,83,2,8,ivory);
}

function sheriff(p:Pens) {
  const {r,line,poly,disc,star,text,clap,trim,frame,sash,lamp,deck}=p;
  // The jail is a separate masonry wing, low and deeply recessed.
  r(116,51,67,74,ink);r(120,54,61,68,soot);
  for(let j=0;j<12;j++)for(let x=122+(j%2)*6;x<177;x+=13)
    r(x,54+j*5,Math.min(11,179-x),4,(j+x)%3?zinc:slate);
  trim(117,46,69,8,slate,steel);
  for(const x of [142,162]){
    r(x,69,16,29,soot);r(x+1,70,14,26,black);
    r(x+2,72,12,9,fire);
    for(let i=3;i<15;i+=4)r(x+i,70,2,26,night);
    r(x,85,16,2,slate);trim(x-1,96,18,4,zinc,steel);
  }
  r(144,110,26,6,ink);for(let i=0;i<6;i++)r(146+i*4,111,2,4,slate);
  // Tall midnight-blue front with a gilt six-point badge.
  r(17,29,122,98,ink);clap(19,31,117,94,zinc,slate,steel);
  r(17,25,122,29,night);r(21,27,114,24,navy);
  poly(ink,11,29,58,17,77,2,97,17,144,29);
  poly(zinc,20,26,60,17,77,5,95,17,136,26);
  line(13,27,56,16,steel,2);line(96,16,141,27,steel,2);
  disc(77,16,16,ink);disc(77,16,14,oak);disc(77,16,12,night);
  star(77,16,13,honey,6);disc(77,16,4,copper);disc(77,16,2,ivory);
  text('SHERIFF',78,31,2,pearl,black);
  for(const x of [26,128])star(x,38,6,copper);
  trim(13,51,130,6,slate,steel);
  poly(night,16,57,139,57,145,67,9,67);
  for(let x=21;x<138;x+=8)line(x,57,x-4,65,slate,2);
  trim(7,65,140,6,slate,pearl);
  r(20,71,115,5,night);r(21,110,114,15,slate);
  sash(33,79,31,30,steel);
  r(73,75,31,50,ink);r(76,77,25,48,oak);sash(78,79,21,21,copper,false);
  frame(79,106,17,14,umber);r(95,102,3,3,wheat);
  // Framed wanted broadside with an ink portrait and hat.
  r(109,82,20,29,umber);r(111,83,16,25,wheat);
  r(113,85,12,2,oak);disc(119,94,4,cedar);r(114,90,11,2,ink);r(116,88,7,3,soot);
  poly(soot,113,102,116,97,122,97,125,102);r(114,104,10,1,oak);
  for(const x of [13,132]) {
    r(x,69,7,58,ink);r(x+1,69,4,55,steel);r(x+1,70,1,53,pearl);
    r(x-1,115,9,10,slate);r(x-1,115,9,2,steel);
    line(x+2,84,x+(x===13?15:-10),70,steel,3);
  }
  lamp(69,70);lamp(106,70);
  deck(7,129,174);trim(66,128,45,5,zinc,steel);
  r(21,117,44,4,umber);r(22,117,42,1,wheat);
  for(const x of [25,58])r(x,121,3,6,ink);
}

function bank(p:Pens) {
  const {r,line,poly,disc,star,text,trim,frame,glass,lamp,deck,u}=p;
  // Rose sandstone with a deep cut pediment and a stamped gold dollar.
  const brown=rgb(0x935746),rose=rgb(0xcf8b69),cream=rgb(0xffdb9c);
  poly(ink,19,35,94,3,173,35,180,132,12,132);
  r(17,58,159,74,brown);
  for(let j=0;j<8;j++)for(let x=18+(j%2)*8;x<174;x+=16)
    r(x,62+j*8,Math.min(15,175-x),7,j===0?cedar:rose);
  poly(ink,5,35,95,0,187,35,187,40,5,40);
  poly(rose,10,35,95,3,182,35);poly(umber,25,33,95,8,166,33);
  line(9,35,95,2,cream,3);line(95,2,181,35,cream,3);
  for(const sign of [-1,1])for(let i=0;i<3;i++) {
    line(95+sign*17,23+i*4,95+sign*(31+9*i),24+i*4,clay,2);
  }
  disc(96,22,15,ink);disc(96,22,13,wheat);disc(96,22,11,oak);
  text('$',96,15,2,honey,umber);
  trim(5,36,182,6,rose,ivory);
  for(let i=11;i<183;i+=6)r(i,40,3,4,cream);
  r(13,44,166,24,ink);r(15,45,162,20,navy);
  text('BANK',96,45,3,ivory,black);
  for(const x of [39,153]){star(x,55,8,copper);disc(x,55,2,wheat);}
  trim(8,67,176,6,brown,cream);
  // Tall iron fanlights flanking the recessed, copper-clad double doors.
  for(const x of [46,146]) {
    disc(x,94,13,umber);disc(x,94,10,amber);
    r(x-13,94,26,28,umber);glass(x-10,94,20,25);
    for(let j=-2;j<=2;j++) {
      line(x,96,x+j*4,85+Math.abs(j)*2,ink);
      r(x+j*4,95,1,25,ink);
    }
    r(x-11,94,22,2,ink);r(x-11,105,22,1,umber);
    trim(x-13,120,26,4,cedar,ivory);
  }
  r(76,78,40,54,umber);r(79,81,34,50,black);glass(81,83,30,8);
  for(const x of [81,97]){
    r(x,93,14,38,night);frame(x,93,14,38,lagoon);
    for(const y of [95,114])frame(x+2,y,10,14,viridian);
    r(x===81?91:99,108,2,7,honey);
  }
  for(const x of [18,63,119,164]) {
    r(x-3,73,17,58,umber);
    r(x,77,10,47,cream);r(x+7,77,3,47,rose);
    for(const i of [1,4,7])r(x+i,81,u,39,copper);
    r(x-3,74,16,5,rose);r(x-4,74,18,2,ivory);r(x-1,79,12,2,cedar);
    r(x-1,120,12,6,wheat);r(x-3,125,16,6,rose);r(x-3,125,16,2,ivory);
  }
  lamp(76,76);lamp(116,76);
  deck(9,137,174);
  trim(13,131,166,6,cedar,wheat);trim(54,134,84,5,rose,cream);trim(47,138,98,5,clay,wheat);
}

function hotel(p:Pens) {
  const {r,line,poly,disc,text,clap,sash,trim,glass,lamp,deck,u}=p;
  // A corner hotel with a blue mansard and a copper-roofed octagonal tower.
  const cream=rgb(0xffdead),blue=rgb(0x356073),blueLit=rgb(0x79999a);
  r(27,24,13,39,umber);r(28,27,6,30,clay);trim(24,22,19,6,oak,wheat);
  r(16,65,141,117,ink);clap(19,68,132,110,wheat,clay,cream);
  poly(night,7,67,25,32,134,32,156,67);
  poly(blue,12,63,27,34,132,34,150,63);
  for(let i=0;i<5;i++){
    const y=38+i*5;
    r(25-i*2,y,109+i*3,1,slate);
    for(let j=0;j<14;j++)r(26+(i%2)*3+j*7,y-3,u,3,blueLit);
  }
  trim(21,30,115,5,lagoon,sage);
  for(const x of [36,82]) {
    r(x,46,23,20,navy);sash(x+3,45,17,19,cream,x===36);
    poly(night,x-4,47,x+11,34,x+26,47);poly(cream,x-2,46,x+11,36,x+24,46);
    poly(viridian,x+3,45,x+11,39,x+19,45);
    line(x-3,46,x+11,34,steel,2);line(x+11,34,x+25,46,steel,2);
  }
  trim(10,65,139,7,oak,ivory);
  for(let x=14;x<128;x+=7)r(x,69,3,5,cream);
  for(const x of [24,51,78,105]) {
    sash(x,78,19,34,navy,x!==51);
    trim(x-2,75,23,5,viridian,ivory);
    r(x+4,85,11,1,cedar);
  }
  // An overhanging balcony with alternating turned balusters and rosettes.
  r(12,102,118,3,navy);r(12,101,118,1,cream);
  for(let x=14;x<128;x+=6) {
    r(x,104,2,13,cream);r(x-1,107,4,4,copper);r(x,108,2,2,ivory);
  }
  for(const x of [13,45,71,99,124]){
    r(x,70,4,47,lagoon);r(x,74,2,43,ivory);
    line(x+1,83,x+10,72,cream,2);
  }
  trim(8,116,132,6,navy,wheat);
  r(17,121,119,57,umber);clap(19,126,111,51,lagoon,navy,viridian);
  r(51,133,41,46,ink);r(54,135,35,42,wheat);
  for(const x of [55,72]){r(x,137,16,40,navy);glass(x+2,139,12,22);r(x+1,150,14,1,umber);r(x+2,164,12,9,lagoon);}
  for(const x of [24,98])sash(x,134,20,30,ivory);
  for(const x of [13,47,92,122]) {
    r(x,122,5,60,ink);r(x+1,123,3,55,cream);
    for(const y of [125,166,175])trim(x-2,y,9,5,copper,ivory);
  }
  // A broad illuminated name board projects over the pavement.
  r(17,107,108,28,ink);r(19,108,104,25,lagoon);r(20,109,102,24,navy);
  r(20,109,102,1,cream);r(20,132,102,1,copper);
  for(const x of [23,118])disc(x,120,2,honey);
  text('HOTEL',71,110,3,bulb);
  lamp(49,134);lamp(94,134);
  // At dusk a lit bay on each floor turns the corner of the street.
  poly(ink,121,57,177,57,177,176,168,181,130,181,121,176);
  for(const [x,a,c] of [[123,13,clay],[136,27,cream],[163,12,cedar]])r(x,58,a,117,c);
  for(const [j,y] of [65,106,146].entries()){
    r(121,y-4,55,6,navy);
    for(const [x,w] of [[124,11],[139,21],[164,10]]){
      const on=x===139||j===2||j===0&&x===124;
      r(x,y+3,w,25,umber);glass(x+2,y+5,w-4,21,on);r(x,y+14,w,2,oak);
      if(x===139)r(148,y+4,2,22,oak);
    }
    trim(119,y+29,60,7,lagoon,wheat);
    r(135,y+31,28,2,viridian);
    for(const x of [120,134,161,174]){r(x,y,3,29,copper);r(x,y,1,29,ivory);}
  }
  poly(ink,113,57,126,39,138,20,147,10,153,10,163,24,178,48,184,57);
  poly(blue,117,56,131,36,149,12,161,27,180,56);
  poly(viridian,118,55,149,12,135,55);poly(lagoon,149,13,181,56,164,56);
  for(const x of [117,134,150,164,180])line(149,14,x,55,x<150?sage:navy,2);
  trim(114,55,70,8,navy,ivory);r(131,58,37,2,blueLit);
  r(148,3,3,13,ink);disc(149,8,5,umber);disc(149,7,3,wheat);r(149,0,1,5,ivory);
  deck(5,185,179);trim(39,183,65,5,clay,ivory);trim(34,187,76,5,cedar,wheat);
}

function smith(p:Pens) {
  const {r,line,poly,disc,text,boards,sash,deck,trim,u}=p;
  // Open-sided blacksmith's bay, low plank workshop to its right.
  poly(ink,10,61,41,38,151,38,182,61,182,115,10,115);
  boards(112,59,68,54,oak,umber,cedar);
  // A tall chimney of alternating courses, widening into the forge hood.
  poly(ink,23,52,29,9,48,9,57,53);
  for(let j=0;j<15;j++){
    const x=28-Math.floor(j/4);
    r(x,8+j*4,20+Math.floor(j/3)*2,3,j%3===0?cedar:oak);
    r(x+3+j%2*8,8+j*4,1,3,umber);r(x,8+j*4,3,3,clay);
  }
  trim(23,5,31,7,umber,copper);
  r(27,2,24,4,ink);r(28,2,19,2,clay);
  poly(soot,3,58,30,32,155,32,188,57,187,63,3,63);
  poly(slate,7,56,31,34,154,34,183,56);
  for(let x=12;x<178;x+=8)line(34+(x-12)*.72,35,x,55,x%3===0?zinc:night,2);
  trim(4,56,184,7,umber,clay);
  r(56,24,100,29,ink);boards(59,26,94,24,umber,ink,oak);
  trim(53,21,106,6,oak,copper);text('SMITH',106,28,3,wheat,black);
  // A wrought horseshoe on an iron bracket.
  line(15,49,32,34,ink,3);r(11,33,43,4,ink);
  for(const x of [16,36])r(x,36,2,6,ink);
  for(const [x,y,a,b] of [[16,40,16,49],[16,49,21,54],[21,54,31,54],[31,54,36,49],[36,49,36,40]]){
    line(x-1,y-1,a-1,b-1,black,6);line(x,y,a,b,steel,4);
  }
  for(const x of [16,36]){r(x-1,39,6,3,pearl);r(x+1,45,1,2,night);}
  r(14,63,95,49,black);r(22,67,55,43,garnet);
  poly(soot,15,86,30,64,58,64,74,86);
  r(22,84,48,8,oak);r(23,85,45,3,clay);
  r(28,88,36,20,umber);r(31,90,30,14,fire);
  poly(amber,32,103,34,95,39,99,41,90,45,97,51,87,53,98,57,94,60,103);
  poly(bulb,36,103,41,97,44,100,49,94,52,102,55,99,57,103);
  r(22,103,47,6,oak);r(21,102,48,2,honey);
  for(const x of [38,46,49,53])r(x,85-x%4,u,2,honey);
  // Iron tongs, mallet and the long horn of the anvil.
  for(const x of [77,84,92]){line(x,68,x+2,91,steel);r(x-1,66,4,4,zinc);}
  r(89,71,12,4,cedar);
  r(68,102,18,13,oak);r(69,104,3,8,copper);
  poly(ink,51,90,98,90,94,96,85,97,81,101,88,105,66,105,72,98,62,97);
  poly(zinc,52,91,97,91,93,94,65,94);
  r(55,90,42,1,pearl);r(68,103,18,1,steel);
  sash(121,69,23,24,copper);
  for(const x of [11,105,175]){
    r(x,61,7,55,ink);r(x+1,63,4,49,cedar);r(x+1,65,1,44,copper);
    line(x+2,74,x+(x===11?14:-9),62,clay,3);
  }
  for(let j=0;j<3;j++){
    const x=120+j*8;
    line(x,110,x+6,91,ink,3);line(x,109,x+6,90,steel);
  }
  deck(5,117,181);
  const x=158,y=99;
  disc(x,y,17,ink);disc(x,y,15,clay);disc(x,y,13,umber);
  for(let i=0;i<10;i++)line(x,y,x+13*Math.cos(i*.628),y+13*Math.sin(i*.628),copper,1.5);
  disc(x,y,4,ink);disc(x,y,2,steel);
}

function store(p:Pens) {
  const {r,poly,disc,diamond,text,clap,trim,glass,frame,deck,crate,u}=p;
  // Green stepped front with an ochre cartouche above the shop blind.
  r(15,27,163,86,ink);clap(18,30,157,81,lagoon,navy,viridian);
  r(22,16,148,23,navy);r(40,8,113,28,lagoon);
  trim(10,25,170,7,viridian,wheat);trim(19,14,156,6,viridian,ivory);
  trim(37,6,119,8,viridian,wheat);
  for(const x of [23,159]){
    r(x,16,10,31,lagoon);r(x+1,19,3,26,sage);diamond(x+4,30,5,wheat);
  }
  r(35,12,122,32,ink);r(37,13,118,28,oak);r(40,15,112,24,wheat);
  r(41,16,110,1,ivory);r(41,38,110,1,clay);
  text('STORE',96,16,3,navy,copper);
  for(const x of [46,145])diamond(x,27,4,red);
  r(18,49,157,20,navy);
  // A pair of shop windows with shelves of tins and jars.
  for(const x of [25,115]) {
    r(x-2,64,55,43,ink);glass(x,65,51,39);
    for(const y of [83,99]) {
      for(let j=0;j<8;j++){
        const a=x+3+j*6,b=y-4-(j*5+x+y)%7;
        r(a,b,4,y-b,[garnet,clay,navy,lagoon][(x+y+j)%4]);
        r(a+1,b-1,2,2,umber);r(a,b+2,4,2,wheat);
      }
      r(x,y,51,2,soot);
    }
    for(const i of [15,34])r(x+i,65,2,39,umber);
    r(x-2,104,55,5,copper);
  }
  r(80,61,31,51,ink);r(83,63,25,49,wine);
  glass(86,66,19,25,false);r(94,66,2,26,umber);r(86,76,19,2,ink);
  frame(86,96,19,12,oak);r(102,94,4,2,honey);
  // The stripes flare toward the road, each with a separate scallop.
  for(let i=0;i<15;i++){
    const a=20+i*10,b=5+i*12;
    const c=i%2?ivory:viridian;
    poly(c,a,42,a+10,42,b+12,62,b,62);
    poly(i%2?wheat:sage,a,42,a+3,42,b+4,62,b,62);
    r(b,61,12,5,i%2?wheat:lagoon);
    r(b+1,66,10,2,i%2?wheat:lagoon);r(b+3,68,6,1,i%2?wheat:lagoon);
    r(b,61,12,1,c);
  }
  trim(16,40,158,5,lagoon,ivory);
  for(const x of [11,173]){
    r(x,66,5,49,night);r(x+1,66,3,48,cedar);r(x+1,66,u,48,copper);
  }
  deck(5,117,181);
  // Open fruit bins, a small flour sack and two tied tea chests.
  for(const x of [19,40]) {
    for(let i=0;i<10;i++)disc(x+2+(i*7)%17,102-i%4,2,x===19?(i%2?red:vermilion):honey);
    crate(x,103,21,13);
  }
  poly(umber,62,116,63,103,69,97,77,102,79,115);
  poly(wheat,63,114,64,104,70,98,74,103,76,114);
  r(67,98,6,2,oak);diamond(70,108,3,cedar);
  crate(131,101,28,15);crate(152,96,20,17);crate(118,105,19,10);
}

function stable(p:Pens) {
  const {r,line,poly,disc,text,boards,trim,deck,glass,lamp,u}=p;
  // Dutch barn, with a projecting hayloft and a block and tackle.
  poly(ink,15,65,38,26,92,3,150,26,177,65,177,122,15,122);
  poly(wine,19,65,40,29,92,7,149,29,173,65,173,119,19,119);
  for(let x=23;x<173;x+=6) {
    const y=x<42?62-(x-23)*1.6:x<92?31-(x-42)*.44:x<147?10+(x-92)*.4:32+(x-147)*1.38;
    r(x,y,2,118-y,garnet);r(x+2,y,1,118-y,red);
  }
  poly(soot,91,5,110,5,158,24,186,64,174,64,148,28);
  for(const [x,y,a,b] of [[6,63,34,24],[34,24,92,1],[92,1,151,23],[151,23,179,63]]){
    line(x,y,a,b,ink,6);line(x,y,a,b,clay,4);line(x,y,a,b,wheat,2);
  }
  r(76,19,36,32,ink);boards(79,20,30,29,cedar,umber,clay);
  r(81,22,26,26,black);
  glass(82,23,24,16);r(93,23,2,16,umber);r(82,30,24,2,umber);
  for(let x=81;x<107;x+=2)r(x,39-x%6,2,10+x%6,x%3===0?copper:wheat);
  trim(70,48,48,5,cedar,wheat);
  line(93,20,122,16,umber,4);line(94,20,123,16,copper);
  disc(122,19,4,ink);disc(122,19,2,steel);r(124,20,1,26,copper);
  r(121,45,4,2,ink);r(120,42,1,4,ink);
  r(31,53,128,26,ink);r(34,54,122,23,umber);r(37,55,116,20,garnet);
  text('STABLE',95,55,3,wheat,black);
  // Barn opening, white cross braces and the shadow of a stall door.
  r(26,79,137,42,black);trim(19,77,152,5,cedar,wheat);
  r(102,83,56,35,umber);r(105,83,49,35,ink);
  for(const x of [17,143]){
    boards(x,81,31,40,wine,garnet,red);
    for(const j of [0,27])r(x+j,81,3,40,wheat);
    line(x+1,82,x+27,117,wheat,3);line(x+27,82,x+1,117,wheat,3);
  }
  r(54,85,5,36,oak);r(94,82,6,39,cedar);
  for(const x of [54,94])r(x,84,1,36,copper);
  lamp(54,81);lamp(98,81);
  // A narrow blaze, two ears and a leather noseband above the half-door.
  poly(cedar,66,114,64,101,69,92,67,84,73,88,80,87,86,83,85,93,89,101,87,108,80,111,78,115);
  poly(clay,70,92,79,89,85,94,88,101,80,104,75,97);
  poly(wheat,78,90,81,91,84,100,81,103,79,97);
  r(75,93,3,3,black);r(75,93,1,1,bulb);
  r(83,95,2,2,ink);line(71,90,79,101,umber,2);line(78,102,88,99,ink,2);
  r(82,104,7,3,umber);r(85,104,2,1,ink);
  boards(56,109,42,13,oak,umber,clay);trim(54,108,46,5,cedar,wheat);
  for(const [x,y] of [[105,105],[114,91],[126,106]]){
    r(x,y,21,15,copper);
    for(let j=0;j<7;j++)r(x+j%3,y+j*2,17+j%4,u,wheat);
    for(const k of [4,16])r(x+k,y,1,15,umber);
  }
  deck(6,125,179);
  // A full-size spare wheel leans against the door.
  disc(161,110,16,ink);disc(161,110,14,copper);disc(161,110,12,umber);
  for(let j=0;j<10;j++)line(161,110,161+12*Math.cos(j*.628),110+12*Math.sin(j*.628),clay,2);
  disc(161,110,4,soot);disc(161,110,2,steel);
}

function station(p:Pens) {
  const {r,line,poly,disc,text,clap,sash,trim,glass,deck,crate,lamp}=p;
  // A low passenger depot, bay-window ticket office and a semaphore mast.
  r(12,65,159,68,ink);clap(15,68,153,62,wheat,clay,ivory);
  r(16,112,151,19,lagoon);r(16,110,151,3,navy);
  for(const x of [23,132]) {
    r(x,79,23,54,navy);sash(x+2,81,19,29,sage);r(x+3,117,17,11,viridian);
    r(x+16,114,4,2,honey);
  }
  sash(50,81,17,25,navy);
  r(112,25,12,23,umber);r(112,27,6,17,cedar);trim(110,24,16,5,oak,copper);
  poly(ink,2,68,31,40,147,40,177,68,177,72,2,72);
  poly(wine,6,66,32,42,147,42,172,66);
  for(let i=0;i<5;i++){
    const y=44+i*4,x=30-i*4;
    r(x,y,116+i*9,1,red);
    for(let j=0;j<13;j++)r(x+4+j*9,y+1,1,3,garnet);
  }
  trim(1,66,178,7,navy,ivory);
  for(const x of [9,157]) {
    r(x,72,6,62,navy);r(x+1,73,3,58,sage);
    for(const dir of [-1,1])line(x+1,85,x+1+dir*11,73,lagoon,2);
  }
  poly(ink,53,53,90,13,127,53,127,73,53,73);
  poly(viridian,58,50,90,17,122,50);
  line(50,51,89,12,night,5);line(89,12,129,51,night,5);
  line(50,51,89,12,ivory,2);line(89,12,129,51,ivory,2);
  r(89,3,3,13,navy);disc(90,6,4,umber);disc(90,5,2,copper);
  // Luminous clock face, hands and twelve individual hour markers.
  disc(91,39,17,ink);disc(91,39,15,copper);disc(91,39,13,bulb);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    r(90+10*Math.cos(a),38+10*Math.sin(a),2,2,umber);
  }
  line(90,38,84,32,ink,2);line(90,38,97,35,ink,2);disc(91,39,2,oak);
  r(44,55,93,25,ink);r(46,57,89,21,navy);
  text('DEPOT',91,57,3,wheat,black);
  // Glazed ticket bay with the window slid halfway up.
  poly(ink,63,79,119,79,116,131,105,136,77,136,65,131);
  for(const [x,w] of [[66,11],[79,25],[106,10]]) {
    r(x,80,w,50,lagoon);glass(x+1,84,w-2,22,x!==66);
    r(x,92,w,2,navy);r(x+1,110,w-2,14,viridian);
  }
  r(81,98,21,8,umber);r(84,101,15,5,amber);trim(75,105,34,5,clay,wheat);
  lamp(56,71);lamp(126,71);
  // A red blade and a tiny green spectacle on an iron post.
  r(176,20,6,116,ink);r(177,21,3,112,steel);
  for(let j=0;j<5;j++)r(177,28+j*19,3,9,wine);
  r(171,15,16,19,ink);disc(179,22,5,garnet);disc(179,22,3,fire);
  disc(179,30,3,sage);line(174,24,149,14,ink,7);
  line(175,25,150,15,red,5);line(155,17,153,22,ivory,3);
  deck(4,137,184);
  for(const y of [114,119,127])trim(20,y,36,4,oak,copper);
  for(const x of [23,48])r(x,117,3,17,umber);
  crate(118,117,20,17);crate(139,122,19,12);
  r(120,110,15,9,oak);r(119,110,17,2,clay);
  for(const x of [122,131])r(x,110,2,9,wheat);
}

// In the back streets the eye catches a roof pitch, a band of lit windows
// and the silhouette of a trade sign well before the timber detail.
function streetTools({r,line,trim,sash,frame,disc,poly,u}:Pens) {
  function stack(x:number,y:number,h:number) {
    r(x,y+3,10,h,ink);r(x+1,y+3,6,h-1,oak);
    for(let i=5;i<h;i+=4)r(x+1,y+i,7,u,copper);
    trim(x-2,y,14,5,umber,clay);
  }
  function door(x:number,y:number,c:Col,warm=true) {
    r(x,y,21,36,ink);r(x+2,y+2,17,34,c);
    sash(x+4,y+4,13,16,clay,warm);frame(x+5,y+24,11,9,umber);
    r(x+15,y+22,2,2,honey);trim(x-2,y+35,25,4,cedar,wheat);
  }
  function pickets(x:number,y:number,n:number,c:Col) {
    for(const j of [6,14])r(x,y+j,n*6,3,umber);
    for(let i=x;i<x+n*6;i+=6) {
      poly(c,i,y+20,i,y+4,i+2,y,i+4,y+4,i+4,y+20);
      r(i,y+4,1,16,wheat);r(i+1,y+6,1,1,ink);r(i+1,y+14,1,1,ink);
    }
  }
  function barrel(x:number,y:number) {
    r(x+1,y,13,19,ink);r(x,y+3,15,13,umber);
    for(let i=1;i<14;i+=3)r(x+i,y+2,2,15,i<7?clay:cedar);
    for(const i of [3,13]){r(x,y+i,15,3,slate);r(x+1,y+i,8,1,steel);}
    r(x+2,y,10,1,wheat);
  }
  function wheel(x:number,y:number,rad:number) {
    disc(x,y,rad,ink);disc(x,y,rad-2,copper);disc(x,y,rad-3,umber);
    for(let j=0;j<8;j++)line(x,y,x+(rad-3)*Math.cos(j*Math.PI/4),y+(rad-3)*Math.sin(j*Math.PI/4),clay,1.5);
    disc(x,y,3,ink);disc(x,y,2,steel);
  }
  return {stack,door,pickets,barrel,wheel};
}

function laundry(p:Pens) {
  const {r,line,poly,clap,sash,trim,deck,lamp,boards}=p;
  const {stack,barrel,door}=streetTools(p);
  // Washhouse and boiler room share a low corrugated roof.
  r(86,53,113,51,ink);boards(90,60,106,43,cedar,umber,clay);
  for(const x of [103,132,161])sash(x,73,20,19,copper,x!==161);
  r(132,17,6,36,night);r(133,18,2,30,steel);trim(129,14,12,5,slate,steel);
  poly(slate,88,41,180,41,196,62,81,62);
  for(let i=91;i<185;i+=8)line(i,42,i+3,58,zinc,2);
  trim(83,58,112,6,navy,steel);
  // A pair of gables, one blue and one ochre.
  stack(24,7,32);
  r(11,38,86,66,ink);clap(14,40,81,61,viridian,lagoon,sage);
  poly(navy,4,42,49,1,106,35,102,45,11,45);
  poly(lagoon,15,39,50,7,90,39);
  for(const [x,a] of [[5,49],[97,49]])line(x,40,a,1,ink,5);
  for(const x of [5,97])line(x,40,49,1,ivory,2);
  sash(42,19,16,20,ivory);
  trim(8,42,90,6,navy,sage);
  sash(21,58,28,30,ivory);door(62,65,lagoon);
  r(178,49,83,56,umber);clap(181,50,77,52,wheat,clay,ivory);
  stack(238,18,26);
  poly(ink,167,54,184,30,245,30,267,54);poly(wine,173,51,186,32,244,32,262,51);
  for(let i=0;i<4;i++)r(186-i*3,34+i*4,58+i*7,1,red);
  trim(170,50,96,6,cedar,wheat);door(190,65,oak,false);sash(223,64,23,24,cedar);
  // Bundles follow the sagging rope. Keep a little sky behind the shirts.
  for(const x of [84,188]){r(x,18,4,84,ink);r(x,18,2,84,copper);}
  for(let i=0;i<105;i++)r(85+i,23+10*Math.sin(i*Math.PI/104),2,2,ink);
  for(const [x,c] of [[92,ivory],[114,vermilion],[136,pearl],[158,steel]]) {
    const y=23+Math.floor(10*Math.sin((x-77)*Math.PI/104));
    const a=x===114||x===136;
    poly(a?slate:umber,x-1,y,x+17,y,x+16,y+22,x+1,y+23);
    r(x,y,15,20,c);
    if(a){r(x-4,y+1,23,7,c);r(x+5,y,5,3,umber);}
    else r(x,y+15,15,2,x===92?red:ivory);
    for(const j of [1,12])r(x+j,y-3,2,5,cedar);
  }
  lamp(56,48);deck(8,105,254);
  for(const x of [90,117]){
    poly(slate,x,90,x+27,90,x+24,103,x+4,103);r(x,90,27,3,steel);r(x+5,95,13,5,zinc);
  }
  barrel(153,84);barrel(169,85);
}

function barber(p:Pens) {
  const {r,poly,line,disc,clap,trim,sash,deck,glass,lamp,crate}=p;
  const {door,stack}=streetTools(p);
  // Narrow burgundy boarding house above a recessed wooden arcade.
  stack(26,3,31);
  r(16,25,92,91,ink);clap(18,30,87,82,wine,garnet,red);
  poly(ink,6,31,24,9,89,9,111,31);poly(slate,10,28,25,11,88,11,105,28);
  for(let i=17;i<102;i+=8)line(29+(i-17)*.72,12,i,27,zinc);
  trim(8,28,104,6,umber,wheat);
  for(const x of [25,51,77]){sash(x,40,17,23,wheat,x!==77);trim(x-1,37,19,4,clay,ivory);}
  r(17,66,89,9,garnet);door(28,78,cedar,false);sash(63,80,25,22,copper);
  for(let x=14;x<100;x+=7)r(x,59,3,12,wheat);
  trim(12,56,93,4,clay,wheat);trim(9,68,99,7,oak,wheat);
  for(const x of [13,54,96]){r(x,74,5,41,umber);r(x,74,2,40,copper);line(x,85,x+10,74,copper,2);}
  // Service wing with a shed roof and a small sun blind.
  r(191,61,70,53,ink);clap(197,63,61,48,cedar,umber,copper);
  poly(navy,186,39,265,59,265,66,186,66);line(187,39,264,59,sage,2);
  sash(216,74,30,25,wheat,false);trim(209,69,43,6,lagoon,sage);
  // Barber shop. Gilt fascia, paired mirrors and crossed silver scissors.
  r(102,30,101,85,navy);clap(106,33,93,80,sage,lagoon,pearl);
  r(112,19,81,42,navy);trim(108,16,89,6,lagoon,pearl);trim(98,32,109,6,navy,sage);
  disc(152,36,19,ink);disc(152,36,17,wheat);disc(152,36,15,red);
  for(const dir of [-1,1]){
    disc(152+dir*6,43,5,night);disc(152+dir*6,43,4,pearl);disc(152+dir*6,43,2,wine);
    line(152+dir*4,40,152-dir*7,25,ink,4);line(152+dir*4,40,152-dir*7,25,pearl,2);
  }
  disc(153,35,2,honey);
  for(const x of [117,177]){r(x,41,10,3,wheat);r(x+2,46,6,2,wheat);}
  trim(99,55,107,7,lagoon,ivory);
  r(120,72,44,32,navy);glass(123,75,38,25);r(141,75,2,25,umber);
  for(const x of [131,152]){disc(x,86,6,umber);disc(x,86,4,steel);r(x-6,95,13,5,oak);}
  door(171,78,lagoon);lamp(165,61);
  // Large red, white and blue spiral. The end caps are separate brass balls.
  r(92,47,30,4,ink);r(92,98,28,4,ink);r(96,49,17,53,ink);
  for(let y=53;y<99;y++)for(let x=98;x<111;x++) {
    const stripe=((x-98+y-53)%24)>>2;
    r(x,y,1,1,stripe===0||stripe===1?red:stripe===3?lagoon:ivory);
  }
  for(const y of [48,100]){disc(104,y,6,umber);disc(104,y,4,wheat);trim(95,y+(y===48?2:-4),19,6,oak,wheat);}
  deck(9,117,255);crate(231,97,23,17);
}

function bakery(p:Pens) {
  const {r,poly,line,disc,trim,sash,clap,glass,deck,boards}=p;
  const {stack,door,barrel}=streetTools(p);
  // The firing end of the brick bakehouse and the open arch of its oven.
  stack(19,12,52);stack(38,23,37);
  r(11,49,82,57,umber);
  for(let j=0;j<10;j++)for(let x=12+j%2*6;x<88;x+=13)r(x,50+j*6,12,5,(x+j)%4?clay:cedar);
  poly(slate,5,51,17,36,81,36,99,51);trim(6,49,90,6,oak,wheat);
  disc(41,85,21,umber);disc(41,85,18,copper);disc(41,85,14,ink);
  r(27,85,28,12,ink);r(30,86,22,10,fire);
  poly(honey,30,95,34,85,39,92,42,81,51,95);trim(22,96,39,6,umber,clay);
  r(185,60,74,45,night);boards(189,61,68,43,lagoon,navy,viridian);
  poly(ink,174,61,183,34,246,34,269,64);poly(zinc,186,60,190,37,244,37,264,60);
  for(let i=197;i<260;i+=7)line(i-14,38,i,59,slate,2);
  trim(188,58,79,6,navy,steel);sash(222,69,23,22,wheat,false);
  // A large golden loaf sits high on the gingerbread gable.
  r(78,41,121,63,umber);clap(81,43,114,61,wheat,clay,ivory);
  poly(umber,70,42,138,1,206,42);poly(oak,84,38,138,7,192,38);
  for(const x of [70,201]){line(x,40,136,1,ink,6);line(x,40,136,1,copper,4);line(x,40,136,1,ivory,2);}
  poly(ink,112,30,117,19,126,16,151,16,160,20,164,29,157,36,118,36);
  poly(copper,114,29,120,20,127,18,150,18,158,22,161,29,156,33,119,33);
  for(const x of [126,136,146])line(x,20,x+4,26,ivory,3);
  trim(76,39,124,6,cedar,ivory);
  r(90,63,65,35,umber);glass(93,65,59,30);
  for(const y of [78,91])for(const x of [99,114,129,144]) {
    disc(x,y-3,5,cedar);r(x-4,y-6,7,3,wheat);r(x-7,y,14,2,umber);
  }
  door(164,68,red);
  for(let i=0;i<11;i++) {
    const x=83+i*10,a=75+i*11;
    poly(i%2?ivory:red,x,48,x+10,48,a+11,63,a,63);
    r(a,62,11,5,i%2?wheat:wine);
  }
  trim(80,46,116,5,oak,wheat);deck(9,109,254);
  for(let i=0;i<3;i++)for(let j=0;j<5-i;j++){
    const x=69+j*8+i*4,y=104-i*7;
    disc(x,y,5,umber);disc(x,y,3,copper);
  }
  barrel(207,87);
}

function print(p:Pens) {
  const {r,line,poly,sash,clap,glass,trim,text,lamp,deck}=p;
  const {stack,door}=streetTools(p);
  // A modest white house tucked into the shadow of the typesetter's loft.
  stack(23,32,31);
  r(10,66,85,54,ink);clap(13,66,80,51,steel,zinc,pearl);
  poly(ink,3,68,45,27,84,48,96,68);poly(slate,10,65,45,33,80,50,91,65);
  poly(zinc,13,65,45,33,77,65);line(4,66,44,26,wheat,3);line(44,26,80,65,wheat,3);
  sash(38,46,14,18,ivory);trim(7,66,76,6,slate,pearl);
  door(21,83,slate);sash(50,82,20,25,pearl);
  // Stepped false front with the name set between two printer's rules.
  r(76,20,115,98,ink);clap(81,25,106,91,navy,night,lagoon);
  r(87,9,92,18,ink);r(99,4,68,17,navy);
  trim(96,2,74,6,umber,wheat);trim(84,11,98,6,lagoon,sage);trim(73,20,121,6,lagoon,pearl);
  for(const x of [91,124,157]){sash(x,32,19,24,sage,x!==124);trim(x-2,30,23,4,umber,copper);}
  r(75,61,117,22,ink);r(77,62,113,19,navy);text('PRINT',134,64,2,pearl,black);
  for(const x of [84,169])for(const y of [68,73])r(x,y,15,2,copper);
  trim(71,57,124,6,lagoon,wheat);trim(72,79,121,6,umber,wheat);
  door(89,83,oak);glass(119,88,57,23);
  for(const x of [118,137,156,175])r(x,88,2,24,umber);
  r(118,102,58,3,umber);r(118,110,58,3,oak);
  for(const x of [78,181]){r(x,84,6,36,umber);r(x,84,2,34,wheat);}
  lamp(114,83);
  // Corner newsstand with newspapers clipped beneath the awning.
  r(189,73,71,45,ink);r(195,83,59,28,umber);
  poly(wine,187,78,194,61,250,61,265,78);
  for(let j=0;j<4;j++)r(196-j,62+j*4,54+j*5,1,red);
  trim(186,75,80,6,cedar,wheat);
  for(const x of [200,218,236]) {
    r(x,84,15,19,wheat);r(x+1,85,13,3,ink);
    for(let i=0;i<4;i++)r(x+2,90+i*3,11,1,cedar);
    r(x+2,90,5,5,slate);
  }
  trim(192,104,68,5,oak,copper);deck(9,121,252);
  for(const x of [132,154,225]) {
    const y=x===154?102:109;
    for(let i=y;i<117;i+=3){r(x,i,20,3,clay);r(x,i,19,2,pearl);}
    r(x+8,y,2,119-y,umber);
  }
}

function saddle(p:Pens) {
  const {r,line,poly,disc,sash,boards,trim,deck,lamp}=p;
  const {stack,door,wheel}=streetTools(p);
  // A tack shop with a shaded porch. Hides dry against the tan-yard wall.
  stack(34,8,35);
  r(10,38,143,65,ink);boards(14,42,135,58,cedar,umber,clay);
  poly(soot,3,45,17,18,129,18,155,44);
  for(let x=11;x<146;x+=8)line(22+(x-11)*.8,20,x,41,slate,3);
  trim(4,40,151,6,umber,copper);
  r(40,6,73,38,ink);r(43,9,67,31,oak);trim(37,4,79,6,cedar,wheat);
  // High pommel, cantle, stirrup and a folded blanket.
  r(56,23,40,9,garnet);r(57,26,38,3,red);r(57,30,38,1,wheat);
  poly(ink,51,26,58,11,69,17,82,17,89,12,95,16,101,26,88,26,80,31,73,30,68,26);
  poly(copper,55,24,59,14,69,19,83,19,90,14,98,24,86,24,79,29,74,28,68,24);
  line(59,15,68,20,ivory,2);line(68,20,82,20,wheat,2);
  r(89,12,3,6,wheat);r(88,11,7,3,ivory);
  r(74,22,6,12,umber);r(75,22,3,10,clay);
  poly(ink,70,38,74,29,79,29,84,38);
  line(71,37,75,30,steel,2);line(77,30,81,37,steel,2);r(71,37,12,2,pearl);
  r(14,47,135,8,umber);door(56,66,umber);sash(24,62,22,25,copper);sash(90,60,37,27,copper);
  for(const x of [14,48,80,137]){r(x,46,6,57,ink);r(x+1,46,3,55,clay);line(x+1,59,x+13,46,copper,2);}
  for(const x of [99,116]){disc(x,70,6,umber);disc(x,70,4,honey);r(x-2,75,3,11,umber);}
  lamp(70,47);
  r(151,57,108,45,ink);boards(155,57,101,44,oak,umber,clay);
  poly(ink,143,57,226,19,267,57);poly(wine,157,54,226,23,260,54);
  poly(cedar,192,54,226,23,258,54);sash(220,35,13,18,wheat,false);
  for(const x of [186,260])line(x,54,225,19,copper,3);
  trim(145,53,120,6,umber,wheat);
  for(const [x,c] of [[162,wheat],[190,clay],[218,copper]]) {
    poly(c,x,64,x+6,67,x+11,63,x+17,67,x+22,64,x+19,75,x+23,89,x+17,87,x+12,91,x+5,87,x,89,x+3,75);
    for(const i of [1,20])r(x+i,63,1,4,ink);
  }
  deck(7,105,254);wheel(249,91,13);
  for(const x of [140,145]){
    disc(x,84,9,umber);disc(x,84,8,wheat);disc(x,84,6,umber);
  }
  line(147,88,151,101,wheat,2);r(142,73,3,5,ink);
}

function photo(p:Pens) {
  const {r,line,poly,disc,clap,sash,trim,glass,frame,deck,lamp,text}=p;
  const {door,stack}=streetTools(p);
  // A glass-roofed studio. Sloping roof panes catch the last cold light.
  r(8,64,92,55,ink);clap(12,64,84,53,slate,night,zinc);
  poly(navy,3,68,31,34,101,34,101,68);poly(zinc,8,64,33,37,96,37,96,64);
  for(let i=35;i<99;i+=14){
    line(i,37,i-23,64,night,3);line(i+3,37,i-20,61,steel,2);
  }
  trim(5,63,93,6,navy,pearl);glass(17,77,65,35);
  for(const x of [17,39,61,83])r(x,76,2,37,umber);
  r(17,86,66,2,umber);
  // Burgundy house with a charming little oriel and a different roofline.
  stack(235,24,34);r(183,53,77,65,ink);clap(185,55,71,61,wine,garnet,red);
  poly(ink,176,57,195,32,237,32,269,57);poly(oak,181,54,197,35,236,35,261,54);
  for(let i=0;i<4;i++)r(197-i*3,37+4*i,38+i*8,1,clay);
  trim(177,54,89,6,cedar,wheat);
  door(228,83,wine,false);sash(192,75,27,26,copper);
  poly(umber,186,78,192,67,218,67,225,78);trim(187,76,38,5,oak,wheat);
  // Scalloped gilt pediment and two framed portraits on the shop wall.
  r(80,27,108,93,night);clap(84,30,100,86,clay,oak,wheat);
  for(const [x,y,a] of [[100,27,15],[167,27,15],[134,28,26]]){
    disc(x,y,a,ink);disc(x,y,a-2,wheat);disc(x,y,a-5,umber);
  }
  r(83,27,100,6,umber);r(102,14,65,17,umber);trim(76,31,117,6,oak,ivory);
  text('PHOTO',134,16,2,ivory);
  for(const x of [94,123,152]){sash(x,39,20,23,wheat,x!==94);trim(x-2,38,24,4,umber,ivory);}
  trim(76,64,117,7,umber,wheat);r(85,71,98,8,umber);
  door(124,83,oak);lamp(134,70);
  for(const x of [95,154]){
    r(x,83,21,28,ink);frame(x+1,84,19,26,wheat);r(x+3,86,15,21,steel);
    disc(x+10,93,5,x===95?ink:umber);disc(x+11,94,3,copper);
    poly(x===95?garnet:slate,x+3,106,x+6,99,x+14,99,x+18,106);
    if(x===95)r(x+4,90,13,2,ink);
  }
  deck(7,121,255);
  // Bellows camera and the dark cloth over the glass plate.
  for(const x of [22,43,65])line(43,94,x,119,ink,3);
  r(27,76,29,20,ink);r(31,78,20,15,oak);
  for(let x=34;x<51;x+=4)r(x,78,2,15,umber);
  r(49,77,5,18,copper);r(53,81,12,10,black);r(61,80,5,12,steel);
  poly(wine,22,75,36,75,32,87,38,101,23,98,17,103);
}

function chapel(p:Pens) {
  const {r,line,poly,disc,sash,clap,trim,glass,deck}=p;
  const {door,stack,pickets}=streetTools(p);
  // Parsonage and a covered passage to the sanctuary.
  stack(30,75,34);
  r(12,107,99,49,ink);clap(14,108,94,44,sage,lagoon,pearl);
  poly(ink,4,108,29,84,96,84,125,108);poly(slate,9,106,31,86,95,86,120,106);
  for(const x of [34,62]){
    sash(x,93,14,13,pearl);poly(navy,x-4,95,x+7,85,x+18,95);
    line(x-4,94,x+6,85,wheat,2);line(x+6,85,x+17,94,wheat,2);
  }
  trim(6,104,104,6,navy,pearl);sash(24,118,22,23,ivory);door(57,117,lagoon);
  r(82,123,40,30,navy);trim(79,119,40,6,zinc,steel);
  // The tall, single bell tower rises from the west end of the nave.
  r(126,91,129,63,ink);clap(129,93,122,60,pearl,steel,ivory);
  poly(ink,117,95,155,56,223,56,267,95);
  poly(slate,145,91,168,59,221,59,259,91);
  for(let i=0;i<6;i++)r(169,61+i*5,54+i*5,1,zinc);
  trim(157,91,109,6,navy,pearl);
  for(const x of [189,211,233]) {
    poly(navy,x,139,x,110,x+7,101,x+14,110,x+14,139);
    glass(x+3,110,8,26);r(x+6,109,2,28,umber);r(x+2,118,10,2,umber);
    poly(honey,x+3,111,x+7,105,x+11,111);
    trim(x-2,138,18,4,slate,steel);
  }
  r(108,90,72,63,night);clap(111,92,66,61,ivory,steel,pearl);
  for(const x of [111,170]){r(x,92,6,61,steel);r(x+1,92,3,61,pearl);}
  r(124,48,40,36,navy);r(127,50,34,31,pearl);
  disc(144,64,11,slate);r(133,64,22,15,slate);
  poly(copper,134,70,138,66,139,59,144,56,149,59,150,66,154,70);
  r(140,60,3,7,honey);r(135,68,18,2,honey);disc(144,71,2,honey);
  trim(119,78,50,6,navy,pearl);
  r(143,1,3,23,umber);r(137,7,15,3,umber);r(143,1,1,16,ivory);r(137,7,15,1,wheat);
  poly(night,116,52,132,34,144,13,155,34,172,52);poly(zinc,122,48,144,17,141,48);
  poly(slate,141,48,144,17,165,48);trim(116,48,56,6,navy,ivory);
  poly(ink,95,97,144,75,194,97);poly(pearl,103,95,144,80,185,95);
  for(const x of [96,189])line(x,95,142,75,ivory,3);
  disc(144,98,13,navy);disc(144,98,10,honey);
  for(let i=0;i<8;i++)line(144,98,144+11*Math.cos(i*Math.PI/4),98+11*Math.sin(i*Math.PI/4),umber);
  disc(144,98,4,wine);disc(144,98,2,bulb);
  disc(144,129,15,navy);r(129,129,30,25,navy);disc(144,129,12,amber);
  r(132,129,24,25,oak);r(143,117,2,37,umber);r(132,128,24,2,umber);
  deck(9,157,250);trim(118,153,52,5,zinc,pearl);trim(112,157,64,6,slate,steel);
  pickets(5,137,8,steel);pickets(81,137,5,steel);pickets(192,137,12,steel);
}

function yard(p:Pens) {
  const {r,line,poly,sash,disc,trim,boards,clap,deck,crate}=p;
  const {stack,door,pickets,barrel,wheel}=streetTools(p);
  // A family courtyard, with room between the two houses for a covered well.
  stack(22,4,33);
  r(11,46,87,51,ink);boards(14,47,80,48,oak,umber,clay);
  poly(ink,4,49,35,12,72,12,106,49);poly(slate,9,47,37,15,70,15,100,47);
  for(let x=14;x<98;x+=7)line(37+(x-14)*.37,16,x,45,zinc,2);
  poly(umber,29,46,53,22,77,46);sash(46,31,15,16,wheat);
  for(const x of [27,76])line(x,44,52,20,copper,3);
  trim(5,46,99,6,cedar,wheat);door(26,61,oak);sash(56,60,24,23,wheat);
  // Lean-to, low log pile and a shuttered green cottage.
  r(145,63,112,35,ink);boards(149,66,42,29,clay,oak,copper);
  poly(umber,139,66,189,39,203,66);line(139,64,190,37,wheat,2);
  stack(237,15,36);r(180,46,80,53,navy);clap(183,48,74,48,viridian,lagoon,sage);
  poly(ink,167,48,212,7,266,48);poly(lagoon,178,45,213,13,256,45);
  line(168,47,211,7,ivory,3);line(211,7,265,47,ivory,3);
  sash(204,25,17,18,pearl,false);trim(170,46,96,6,navy,ivory);
  sash(192,60,23,24,wheat);door(226,61,red);
  for(const x of [184,215]){r(x,60,7,24,navy);for(let y=62;y<83;y+=4)r(x+1,y,5,1,sage);}
  for(let i=0;i<3;i++)for(let j=0;j<4-i;j++){
    const x=150+j*8+i*4,y=94-i*7;
    disc(x,y,5,umber);disc(x,y,3,clay);
  }
  deck(5,101,260);pickets(50,81,11,clay);pickets(136,81,10,copper);pickets(248,81,3,clay);
  // The windlass has its own crank and a tin pail on a rope.
  for(const x of [103,137]){r(x,54,6,44,umber);r(x+1,54,2,35,wheat);}
  poly(ink,92,57,122,34,153,57);poly(wine,98,55,122,38,146,55);trim(92,54,61,6,cedar,copper);
  trim(99,67,51,5,cedar,wheat);r(148,68,2,8,ink);r(148,74,7,3,umber);
  r(122,70,1,15,ink);poly(slate,116,78,130,78,128,88,118,88);r(115,78,16,2,pearl);
  r(99,87,47,14,soot);
  for(let j=0;j<3;j++)for(let i=0;i<4;i++)r(100+i*11,88+j*4,10,3,(i+j)%3?zinc:slate);
  trim(97,85,51,5,zinc,steel);wheel(81,88,13);barrel(202,82);crate(5,86,21,15);
}
