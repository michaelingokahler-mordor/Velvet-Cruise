import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { drawText } from '../core/font';

export type NeonVenue = 'cinema' | 'hotel' | 'gas' | 'diner' | 'welcome' | 'garden' | 'star';

const fronts = {
  cinema: [208,156,cinema], hotel: [208,256,hotel],
  gas: [184,96,gas], diner: [184,104,diner],
  welcome: [160,118,welcome], garden: [112,52,garden], star: [112,128,starPost],
} as const;
const cache = new Map<string,Spr>();

/** The signs face the driver on either verge. Every plinth meets the bottom row. */
export function neonVenue(kind:NeonVenue,density:1|2):Spr {
  const key=kind+density;
  let spr=cache.get(key);
  if(!spr) {
    const [w,h,draw]=fronts[kind];
    const fb=new FB(w*density,h*density);
    draw(pens(new ScaledSurface(fb,density)));
    spr={w:fb.w,h:fb.h,data:fb.data,density};
    spr.mip=halve(spr);
    spr.mip.mip=halve(spr.mip);
    spr.mip.mip.mip=halve(spr.mip.mip);
    cache.set(key,spr);
  }
  return spr;
}

const [ink,night,navy,violet,lilac,chrome,silver,ice]=[
  0x100d22,0x1e1837,0x29284d,0x493568,0x8263a0,0x696b92,0xb7b9d1,0xf6e8ed,
].map(rgb);
const [plum,ruby,red,coral,wine,bronze,brass,sea,jade,mint]=[
  0x52244c,0x902359,0xce2951,0xf65e61,0x622838,0x965042,0xd78b56,0x163951,0x13727c,0x54ccc5,
].map(rgb);
// Only luminous glass, lamps and neon tubes ignore the street's night tint.
const [pink,rose,petal,cyan,frost,orange,amber,gold,cream]=[
  0xf137a6,0xff78b0,0xffd5ec,0x39e5eb,0xb7faff,0xf46940,0xffa640,0xffd368,0xffefb4,
].map(c=>(rgb(c)&0xfeffffff)>>>0);

function pens(fb:ScaledSurface) {
  const u=1/fb.scale;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>fb.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>fb.poly(p,c);
  function line(x:number,y:number,a:number,b:number,c:Col,t=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))/u));
    for(let i=0;i<=n;i++)r(Math.round((x+(a-x)*i/n)/u)*u,Math.round((y+(b-y)*i/n)/u)*u,t,t,c);
  }
  function disc(x:number,y:number,s:number,c:Col) {
    for(let j=-s;j<s;j+=u){
      const dx=Math.round(Math.sqrt(s*s-(j+u*.5)**2)/u)*u;
      r(x-dx,y+j,2*dx,u,c);
    }
  }
  function bevel(x:number,y:number,w:number,h:number,b:number,c:Col) {
    poly(c,x+b,y,x+w-b,y,x+w,y+b,x+w,y+h-b,x+w-b,y+h,x+b,y+h,x,y+h-b,x,y+b);
  }
  function star(x:number,y:number,s:number,c:Col,n=5) {
    for(let i=0;i<n;i++) {
      const angle=Math.PI*2*i/n,rad=s*(n===4?.23:.42);
      poly(c,x,y,x+Math.sin(angle-Math.PI/n)*rad,y-Math.cos(angle-Math.PI/n)*rad,
        x+Math.sin(angle)*s,y-Math.cos(angle)*s,x+Math.sin(angle+Math.PI/n)*rad,y-Math.cos(angle+Math.PI/n)*rad);
    }
  }
  function sign(name:string,x:number,y:number,k:number,edge:Col,grad:Col[]) {
    drawText(fb,name,x+1,y+2,ink,{scale:k,align:'center',outline:ink});
    drawText(fb,name,x,y,grad[0],{scale:k,align:'center',outline:edge,grad});
  }
  function steps(x:number,y:number,w:number,carpet:Col) {
    for(let i=0;i<3;i++){
      const h=y+3*i,d=w/2+3*i;
      r(x-d,h,d*2,3,ink);
      r(x-d+1,h,d*2-2,1,i===0?silver:chrome);
      r(x-d+1,h+1,d*2-2,1,violet);
      r(x-12-i,h,24+i*2,3,carpet);r(x-12-i,h,24+i*2,1,coral);
    }
  }
  function glass(x:number,y:number,w:number,h:number) {
    r(x,y,w,h,brass);r(x,y,w,h*.66,amber);r(x,y,w,h*.37,gold);
    poly(cream,x,y,x+w*.7,y,x,y+h*.45);
    poly(bronze,x,y+h,x+w,y+h*.64,x+w,y+h);
    r(x,y+h-3,w,3,wine);r(x+w-2,y,2,h,bronze);
  }
  return {r,poly,line,disc,bevel,star,sign,steps,glass,u};
}
type Pens=ReturnType<typeof pens>;

/** Freestanding marker on the workshop road, before the first shopfronts. */
function welcome({r,poly,bevel,sign,star}:Pens) {
  for(const x of [44,108]){
    r(x,46,9,69,ink);r(x+1,60,6,54,violet);r(x+2,74,2,34,cyan);
    bevel(x-6,106,21,10,3,ink);r(x-4,108,17,3,chrome);
  }
  bevel(12,112,136,6,2,ink);r(17,112,126,2,chrome);
  const plate=(x:number,y:number,d:number,c:Col)=>poly(c,
    x-77*d,y,x-62*d,y-24*d,x,y-37*d,x+62*d,y-24*d,x+77*d,y,
    x+62*d,y+24*d,x,y+37*d,x-62*d,y+24*d);
  for(const [size,col] of [[1.03,ink],[1,pink],[.965,petal],[.93,ink],[.86,sea],[.81,night]])plate(80,53,size,col);
  for(const x of [19,26,134,141]){
    r(x-1,52,3,3,gold);r(x,52,1,1,cream);
  }
  sign('NEON',80,29,3,wine,[petal,rose,pink]);
  sign('CITY',80,56,3,sea,[frost,cyan,cyan]);
  star(80,15,15,orange,4);star(80,15,11,gold,4);star(80,15,6,cream,4);
  for(const x of [35,125])star(x,53,6,cream,4);
}

function garden(p:Pens,base=0) {
  const {r,poly,bevel}=p;
  for(const [x,h] of [[16,23],[74,28],[39,34],[59,38],[94,20]]){
    const y=base+39;
    for(let i=-2;i<=2;i++){
      const tip=y-h+4*Math.abs(i);
      poly(ink,x-6,y,x+8*i,tip,x+5,y);
      poly(i%2?sea:jade,x-3,y,x+8*i,tip+3,x+3,y);
      poly(i<0?lagoonLeaf:jade,x-2,y,x+8*i,tip+4,x+2,y);
    }
  }
  for(const [x,y] of [[14,28],[19,31],[37,25],[84,29],[78,27],[63,24]]) {
    r(x,base+y,5,4,ruby);r(x+1,base+y,3,2,rose);
  }
  bevel(2,base+34,108,18,4,ink);r(5,base+36,102,3,chrome);
  r(8,base+39,96,7,violet);r(8,base+40,96,2,orange);
  r(13,base+40,86,1,gold);r(11,base+47,90,2,night);
}
const lagoonLeaf=rgb(0x46aa97);

function starPost(p:Pens) {
  const {r,bevel,star,disc}=p;
  bevel(46,27,20,90,5,ink);r(49,32,14,81,wine);r(50,33,3,76,gold);r(59,33,3,76,orange);
  for(const y of [42,48,54]){r(40,y,32,5,ink);r(42,y+1,28,2,amber);}
  disc(56,26,22,ink);disc(56,26,20,amber);disc(56,26,18,night);
  star(56,26,16,gold);star(56,26,11,cream);
  garden(p,76);
}

/** The gold crown, terraced wings and portico share a vertical centre line. */
function hotel(p:Pens) {
  const {r,poly,line,disc,bevel,star,sign,steps,glass,u}=p;
  const cx=104;
  // Mast and crown over a stepped glass observation deck.
  r(102,6,4,50,ink);r(103,7,2,33,amber);
  star(cx,10,9,orange,4);star(cx,10,6,cream,4);
  for(let i=0;i<5;i++){
    const w=10+i*8,y=22+i*6;
    r(cx-w,y,w*2,14,ink);r(cx-w+2,y+2,2*w-4,9,bronze);
    r(cx-w+2,y+2,2*w-4,1,gold);r(cx-w+2,y+4,2*w-4,2,wine);
  }
  for(let i=-2;i<=2;i++){
    const x=cx+6*i,y=17+Math.abs(i)*6;
    r(x-2,y,4,40,ink);r(x-1,y+1,2,39,Math.abs(i)===0?cream:amber);
  }
  // Setbacks and dark room bays with lit curtains on selected floors.
  for(const [x,y,w] of [[56,52,96],[34,81,140],[13,123,182],[5,161,198]]){
    r(x,y,w,242-y,ink);r(x+2,y+2,w-4,239-y,navy);
    for(const edge of [x+2,x+w-10]){
      r(edge,y-4,8,232-y,violet);r(edge+2,y-5,3,232-y,bronze);
      r(edge+3,y-5,1,233-y,amber);r(edge+1,y-6,6,3,gold);
    }
    for(let i=0;i<2;i++)r(x+5,y+2+i*4,w-10,2,i===0?amber:brass);
    for(let j=y+11;j<211;j+=10) {
      r(x+10,j-1,w-20,8,night);
      for(let k=x+12;k<x+w-12;k+=8) {
        const key=(Math.floor(k/16)+Math.floor(j/10)*7+x)%13;
        const lit=key===1||key===4||key===10;
        r(k,j,5,6,lit?brass:sea);r(k,j,5,4,lit?gold:violet);r(k,j,5,1,lit?cream:chrome);
        r(k+4,j,u,6,lit?bronze:navy);
      }
    }
  }
  // Fluted central pilasters with a sunrise fan above the sign.
  r(75,58,58,54,night);
  for(const x of [70,130]){
    r(x,46,8,65,ink);r(x+1,47,5,62,bronze);r(x+2,48,2,61,gold);
  }
  for(let j=-4;j<=4;j++){
    const x=cx+j*5.7,y=50+Math.abs(j)*4;
    poly(j%2?bronze:brass,cx,106,x-1,y+5,x,y,x+1,y+5);
    line(cx-1,102,x-1,y+3,j%2?amber:cream);
  }
  disc(cx,105,19,ink);disc(cx,105,17,amber);disc(cx,105,15,wine);
  star(cx,103,13,cream,4);
  bevel(30,99,148,48,8,ink);bevel(32,101,144,44,7,brass);
  bevel(34,103,140,40,6,wine);bevel(35,104,138,38,5,night);
  sign('HOTEL',cx,109,4,bronze,[cream,cream,gold,gold,gold,amber,amber]);
  for(const x of [24,184]){
    poly(ink,x-8,122,x,104,x+8,122,x,140);
    poly(amber,x-6,122,x,108,x+6,122,x,136);
    poly(cream,x-3,122,x,114,x+3,122,x,130);
  }
  for(const y of [145,150]){
    r(41,y,126,4,ink);r(43,y,122,2,y===145?amber:brass);
  }
  // Recessed lobby and stepped canopy. Open transoms cast light onto the stairs.
  r(4,199,200,55,ink);r(7,201,194,49,violet);
  for(let i=0;i<12;i++){
    const x=9+i*16;
    glass(x,213,14,34);r(x,221,14,2,wine);
    r(x+1,214,1,32,brass);r(x+10,229,1,7,cream);
  }
  for(let i=0;i<3;i++){
    const w=101-5*i,y=197+4*i;
    r(cx-w,y,w*2,5,ink);r(cx-w+1,y+1,w*2-2,2,i===0?pink:brass);
  }
  r(48,198,112,15,night);r(48,210,112,3,bronze);
  for(let x=51;x<160;x+=5)r(x,211,2,1,cream);
  for(const x of [50,70,130,150]){
    r(x,208,8,40,ink);r(x+1,209,6,36,bronze);r(x+2,210,2,35,gold);
    r(x-1,242,10,5,brass);r(x,245,8,2,wine);
  }
  for(let i=0;i<4;i++){
    const w=43+6*i,y=182+6*i;
    bevel(cx-w,y,w*2,11,3,ink);r(cx-w+2,y+1,w*2-4,4,wine);
    r(cx-w+2,y+1,w*2-4,1,i%2?gold:amber);
  }
  disc(cx,191,16,ink);disc(cx,191,14,brass);disc(cx,191,12,wine);
  star(cx,191,11,gold);star(cx,191,6,cream);
  r(2,247,204,9,ink);r(4,248,200,2,chrome);r(5,251,198,2,violet);
  steps(cx,247,90,red);
  palm(p,31,1);palm(p,177,-1);
}

function palm({r,line,poly,bevel,u}:Pens,x:number,dir:number) {
  const tx=x+dir*6,ty=185;
  poly(ink,x-4,245,tx-3,ty,tx+2,ty,x+4,245);
  for(let j=1;j<56;j+=4){
    const a=tx-dir*j*.1;
    line(a-2,ty+j,a+1,ty+j+2,bronze,2);r(a,ty+j,2,1,brass);
  }
  for(const side of [-1,1]){
    for(const [dx,dy,bend] of [[14,-17,9],[26,-4,9],[28,14,13],[15,22,10]]){
      const sx=side*dx;
      const top=(t:number)=>ty+dy*t-bend*4*t*(1-t)+side*dir*3*t;
      for(let j=0;j<20;j++){
        const t=j/20,xx=tx+sx*t,yy=top(t),length=2+6*Math.sin(t*Math.PI);
        line(xx,yy,xx+side*(4-t),yy+length,ink,2);
      }
      for(let j=1;j<20;j+=2){
        const t=j/20,xx=tx+sx*t,yy=top(t);
        line(xx,yy,xx+side*2,yy+2+4*Math.sin(t*Math.PI),j%4===1?sea:jade);
      }
      for(let j=0;j<20;j++)line(tx+sx*j/20,top(j/20),tx+sx*(j+1)/20,top((j+1)/20),j<9?mint:jade,u);
    }
  }
  bevel(x-13,238,26,16,4,ink);bevel(x-11,240,22,11,3,sea);
  r(x-12,239,24,2,brass);r(x-10,242,20,1,cyan);r(x-8,249,16,2,navy);
}

/** Twin reels over the movie palace, a wraparound marquee and a single box office. */
function cinema(p:Pens) {
  const {r,poly,line,disc,bevel,star,sign,steps,glass,u}=p;
  r(10,55,188,100,ink);r(14,56,180,94,plum);r(25,35,158,67,ink);
  for(let i=0;i<5;i++){
    const x=21+12*i,y=42-6*i;
    r(x,y,208-2*x,25,ink);r(x+2,y+2,204-2*x,20,violet);
    r(x+2,y+2,204-2*x,2,i%2?pink:cyan);r(x+2,y+5,204-2*x,2,navy);
  }
  for(const x of [7,183]){
    bevel(x,28,18,120,7,ink);bevel(x+2,32,14,114,5,ruby);bevel(x+5,35,8,105,4,plum);
    r(x+8,35,2,99,rose);
    for(let i=0;i<4;i++){r(x+3,42+i*6,12,3,ink);r(x+3,42+i*6,12,1,cyan);}
  }
  // A projecting movie camera. The two five-hole reels read even at half size.
  for(const x of [88,118]){
    disc(x,17,16,ink);disc(x,17,14,pink);disc(x,17,12,navy);disc(x,17,10,chrome);
    for(let k=0;k<5;k++){
      const a=k*Math.PI*2/5;
      disc(x+Math.sin(a)*6,17-Math.cos(a)*6,3,ink);
    }
    disc(x,17,2,petal);
  }
  poly(ink,123,33,146,23,146,51,123,42);
  poly(cyan,126,35,143,28,143,46,126,40);
  bevel(78,28,51,22,4,ink);bevel(81,31,45,17,3,cyan);bevel(83,33,41,14,2,navy);
  r(76,33,5,7,ice);r(86,36,19,2,jade);r(86,40,13,2,jade);disc(117,39,3,rose);
  for(const x of [58,162]){star(x,36,8,navy,4);star(x,36,6,cream,4);}
  for(const x of [35,177])star(x,45,4,gold,4);
  // Glass doors on either side of the red velvet carpet.
  r(32,100,144,49,ink);
  for(let i=0;i<8;i++){
    const x=34+i*18;
    glass(x,103,15,43);r(x,105,15,2,wine);
    r(x,131,15,2,plum);r(x,133,15,1,brass);r(x,142,15,5,red);
    r(x,110,2,21,brass);r(x+2,109,1,20,gold);
  }
  // Framed one-sheets: a ringed planet on one side, a sunset on the other.
  for(const x of [7,173]){
    r(x-3,103,34,46,ink);r(x-1,104,30,42,brass);r(x,105,28,40,night);
    if(x===7){
      disc(x+14,122,9,cyan);disc(x+16,124,7,jade);
      line(x+3,128,x+25,116,pink,2);line(x+2,127,x+25,115,petal);
      star(x+6,112,4,cream,4);star(x+21,134,3,cream,4);
    }else{
      r(x+2,107,24,31,plum);disc(x+14,120,10,orange);disc(x+14,119,8,gold);
      for(let y=118;y<130;y+=3)r(x+2,y,24,1,ruby);
      poly(ink,x+2,136,x+2,122,x+14,130,x+26,123,x+26,136);
      poly(rose,x+7,136,x+14,129,x+21,136);poly(ink,x+10,136,x+14,129,x+18,136);
    }
    r(x+3,139,22,2,pink);r(x+2,106,24,u,cream);
  }
  r(2,147,204,9,ink);r(5,148,198,2,violet);r(8,151,192,1,chrome);
  steps(104,147,126,ruby);
  // Projecting gilded ticket kiosk.
  bevel(87,106,34,44,4,ink);r(90,110,28,37,ruby);r(92,112,24,18,sea);
  poly(mint,92,112,107,112,92,125);r(96,112,1,18,brass);r(111,112,1,18,brass);
  disc(104,122,4,chrome);disc(104,122,2,ink);r(88,130,32,3,ink);r(89,130,30,1,gold);
  for(let x=92;x<118;x+=4)r(x,134,2,12,red);
  r(86,104,36,8,ink);r(88,106,32,3,gold);star(104,140,6,gold);
  for(const side of [-1,1]){
    for(const dx of [18,43,68]){
      const x=104+side*dx;
      r(x-1,134,3,20,bronze);r(x-1,134,1,17,amber);r(x-3,152,7,2,ink);
      if(dx<68)for(let t=0;t<=25;t++)r(x+side*t,137+5*Math.sin(Math.PI*t/25),1,2.5,red);
      disc(x,134,3,brass);disc(x,133,2,gold);
    }
  }
  // Marquee returns angle back into the wall. Keep the centre flat for lettering.
  poly(ink,1,57,26,46,182,46,207,57,207,95,182,105,26,105,1,95);
  for(const side of [-1,1]){
    const x=104+side*78,b=104+side*101;
    poly(ruby,x,49,b,59,b,93,x,102);
    for(let j=0;j<3;j++){
      line(x,50+j*3,b,60+j*3,j===1?ink:pink,2);
      line(x,94+j*3,b,86+j*3,j===1?ink:cyan,2);
    }
    star(104+side*90,76,11,wine);star(104+side*90,76,8,cream);
  }
  r(26,45,156,58,ink);r(27,47,154,54,ruby);r(28,48,152,2,rose);r(28,98,152,2,cyan);
  r(28,52,152,44,plum);bevel(30,57,148,34,4,night);
  for(let x=31;x<180;x+=5){
    r(x,53,2,2,x%2?gold:cream);r(x,93,2,2,x%2?cream:gold);
  }
  sign('CINEMA',104,60,4,ruby,[petal,petal,petal,rose,rose,pink,pink]);
}
/** Low streamline diner, broad chrome valances and a cup above the entrance. */
function diner({r,line,poly,disc,bevel,sign,glass,u}:Pens) {
  bevel(6,37,172,63,8,ink);bevel(8,39,168,58,8,chrome);
  for(let i=0;i<4;i++){
    const y=77+4*i;
    r(9,y,166,1,silver);r(9,y+2,166,2,navy);
    for(const x of [15,56,121,161])r(x-i*2,y,9,1,ice);
  }
  r(4,93,176,11,ink);r(6,94,172,2,red);r(8,98,168,2,navy);
  // Plate glass, pendant lamps, red booths and chrome pedestals.
  bevel(8,44,168,34,4,ink);bevel(10,48,164,26,4,sea);
  for(const x of [13,38,63,88,140]){
    r(x,52,22,17,navy);r(x,52,22,5,plum);r(x,61,22,2,bronze);
    poly(lilac,x,52,x+9,52,x,61);
    r(x+11,49,1,6,ink);disc(x+11,58,3,cream);
    poly(red,x+5,57,x+9,54,x+13,54,x+17,57);
    r(x+6,57,11,1,orange);
    for(const j of [0,19]){
      bevel(x+j,63,4,10,1,wine);r(x+j,63,3,2,coral);r(x+j,66,2,6,red);
    }
    r(x+5,66,14,2,ink);r(x+5,66,14,1,silver);r(x+11,68,2,5,chrome);
    r(x+10,63,2,3,ruby);r(x+13,64,2,2,ice);
    r(x+23,51,2,23,ink);r(x+24,51,u,23,chrome);
  }
  r(9,73,166,3,ink);r(9,73,166,1,cyan);
  // Recessed door and tiled edge.
  bevel(111,44,29,53,4,ink);r(113,48,25,48,ruby);
  r(116,51,19,44,ink);glass(118,54,15,28);
  r(131,70,1,10,ice);r(118,83,15,10,red);r(120,85,11,6,wine);
  for(const [x,w] of [[109,33],[105,41],[102,47]]){
    const y=x===109?95:x===105?98:101;
    r(x,y,w,3,ink);r(x+1,y,w-2,1,silver);
  }
  for(let i=0;i<20;i++)for(let j=0;j<2;j++){
    r(10+i*5,81+j*5,5,5,(i+j)%2?ice:ink);
    if(i<6)r(143+i*5,81+j*5,5,5,(i+j)%2?ice:ink);
  }
  // Bullnose roof with a swept-back wing and hand-bent coffee tubes.
  bevel(1,33,182,18,8,ink);bevel(3,35,178,14,6,red);
  r(6,38,172,2,coral);r(4,42,176,2,rose);r(7,46,170,2,wine);
  r(12,50,160,1,silver);r(15,51,154,1,cyan);
  for(let j=0;j<3;j++){
    const x=5+j*5;
    r(x,14+j*6,174-j*10,5,ink);r(x+2,15+j*6,170-j*10,2,j===1?jade:mint);
  }
  bevel(20,4,116,36,9,ink);bevel(22,6,112,32,8,jade);bevel(24,8,108,28,7,night);
  sign('DINER',73,11,3,ruby,[petal,petal,rose,rose,rose,pink,pink]);
  disc(139,24,23,ink);disc(139,24,21,red);disc(139,24,19,plum);
  disc(148,24,6,cream);disc(148,24,4,plum);
  poly(cream,125,18,149,18,146,30,143,33,132,33,129,30);
  poly(brass,128,20,146,20,144,29,141,31,133,31,131,29);
  r(131,20,11,2,wine);r(132,24,2,4,cream);r(125,35,26,2,cream);
  for(const x of [133,139,145]){
    line(x,9,x-2,12,cream);line(x-2,12,x,15,cream);
  }
}

/** Two pump islands below a cantilevered roof. The shop sits behind them. */
function gas({r,line,poly,disc,bevel,sign,glass,u}:Pens) {
  // Cashier's window, lit shelves and a ribbed kick plate.
  r(91,26,88,67,ink);r(94,35,82,52,chrome);
  for(let i=96;i<177;i+=4)r(i,36,2,51,violet);
  r(95,40,78,33,ink);r(97,42,74,28,sea);r(98,43,71,3,mint);
  for(let j=0;j<3;j++){
    const y=49+j*7;
    r(99,y+5,43,2,ink);r(99,y+5,43,u,chrome);
    for(let i=0;i<9;i++){
      const c=[brass,red,jade,silver][(i+j*i+j)%4];
      r(100+i*5,y+i%2,4,5-i%2,c);
      r(100+i*5,y+i%2,4,1,mint);
    }
  }
  for(const x of [112,134]){
    poly(jade,x-13,46,x-6,46,x-17,60,x-17,53);
    r(x,43,2,27,navy);r(x,44,u,26,silver);
  }
  r(95,73,78,4,red);r(95,77,78,1,coral);r(95,78,78,6,navy);
  r(144,39,25,48,ink);r(146,41,21,44,navy);glass(148,44,17,28);
  r(148,50,17,2,bronze);r(148,73,17,10,violet);r(149,66,2,7,ice);
  r(88,86,94,9,ink);r(90,87,90,2,chrome);r(92,90,86,2,navy);
  // Canopy posts and the low tube lights under the eaves.
  for(const x of [32,78]){
    r(x,30,9,60,ink);r(x+1,36,6,53,navy);r(x+2,36,2,43,chrome);
  }
  poly(ink,1,25,183,25,183,32,175,38,10,38,1,32);
  poly(violet,3,29,181,29,173,36,13,36);
  for(const x of [15,61,107,153]){r(x,34,19,3,jade);r(x+1,35,17,1,frost);}
  r(1,17,182,14,ink);r(2,19,180,10,red);r(2,19,180,2,coral);
  r(2,24,180,3,ice);r(2,28,180,1,orange);
  for(let i=0;i<3;i++)poly(red,121+8*i,29,128+8*i,19,132+8*i,19,125+8*i,29);
  bevel(8,3,103,34,6,ink);bevel(10,5,99,30,5,jade);bevel(12,7,95,26,4,night);
  sign('GAS',73,10,3,jade,[frost,frost,frost,cyan,cyan,cyan,cyan]);
  disc(25,20,19,ink);disc(25,20,17,cyan);disc(25,20,15,navy);
  poly(orange,16,22,25,7,34,22);disc(25,22,9,orange);
  poly(gold,18,22,25,10,25,22);disc(23,22,6,gold);disc(21,21,2,cream);
  // Pump cases, two illuminated meters, hose loops and guard posts.
  for(const x of [22,68]){
    bevel(x-19,87,42,9,3,ink);r(x-16,88,36,2,chrome);r(x-17,91,37,2,navy);
    for(const dx of [-13,12]){
      r(x+dx,75,4,13,ink);r(x+dx+1,76,2,11,brass);r(x+dx+1,77,2,3,amber);
    }
    bevel(x-9,47,19,42,3,ink);r(x-7,50,15,36,red);
    r(x-6,67,2,18,coral);r(x+6,67,2,18,wine);
    bevel(x-11,46,23,21,3,ink);bevel(x-9,48,19,17,2,silver);
    r(x-9,49,19,3,red);r(x-7,53,15,9,night);r(x-6,54,13,4,cyan);r(x-6,59,9,2,sea);
    r(x-8,68,17,2,ice);r(x-8,84,17,3,navy);
    line(x+10,52,x+16,57,ink,3);r(x+16,57,3,23,ink);
    line(x+16,79,x+12,82,ink,3);line(x+12,82,x+9,78,ink,3);
    r(x+9,64,3,15,ink);line(x+10,65,x+14,62,silver,2);
    r(x+11,66,2,6,chrome);r(x+17,58,1,21,chrome);
  }
}
