import { FB, halve, rgb, type Col, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

const cache = new Map<string, Spr>();

/** One shared ground line for the wrecker and the rolling axle of the roadster. */
export function towArt(density: 1 | 2, lit: boolean): Spr {
  const key = density + (lit ? 'on' : 'off');
  let art = cache.get(key);
  if (!art) {
    const target = new FB(208*density, 76*density);
    paint(new ScaledSurface(target, density), lit);
    art = {w:target.w, h:target.h, data:target.data, density};
    art.mip = halve(art);
    art.mip.mip = halve(art.mip);
    cache.set(key, art);
  }
  return art;
}

const glow = (hex:number):Col => (rgb(hex) & 0xfeffffff) >>> 0;
const [ink,black,iron,steel,chrome,white] = [0x211c2b,0x151629,0x443f50,0x758594,0xb5c9ca,0xfff1d0].map(rgb);
const [navy,sea,teal,mint,glass,sky] = [0x233d50,0x285863,0x438e89,0x9bd5bb,0x397595,0x78bdd6].map(rgb);
const [umber,rust,clay,copper,gold,cream] = [0x5c3032,0x913e2c,0xba5a31,0xe3873e,0xffbf4f,0xf6d597].map(rgb);
const [wine,red,paintRed,coral] = [0x821f30,0xc41c2b,0xff3026,0xff7752].map(rgb);
const [bulb,amber,lemon,tail] = [0xfff8d2,0xff922c,0xffdf53,0xff4231].map(glow);

function paint(f:ScaledSurface, lit:boolean):void {
  const d=f.scale, unit=1/d;
  const r=(x:number,y:number,w:number,h:number,c:Col)=>f.rect(x,y,w,h,c);
  const poly=(c:Col,...p:number[])=>f.poly(p,c);
  function line(x:number,y:number,u:number,v:number,c:Col,w=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))*d));
    for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,w,w,c);
  }
  function oval(x:number,y:number,a:number,b:number,c:Col) {
    for(let j=-b;j<b;j+=unit){
      const dx=Math.round(a*d*Math.sqrt(1-((j+unit*.5)/b)**2))/d;
      r(x-dx,y+j,2*dx,unit,c);
    }
  }
  function wheel(x:number,y:number,radius:number,truck=false) {
    const a=radius-1;
    oval(x-2,y,a+1,radius,black);
    oval(x,y,a,radius,ink);
    oval(x,y,a-1,radius-1,iron);
    oval(x,y+1,a-1,radius-2,black);
    oval(x,y,a-3,radius-3,steel);
    oval(x,y-1,a-4,radius-5,truck?cream:chrome);
    oval(x,y,a-5,radius-5,truck?rust:iron);
    if(truck) {
      for(let i=0;i<6;i++) {
        const angle=i*Math.PI/3;
        r(x+Math.cos(angle)*3,y+Math.sin(angle)*3,1,1,chrome);
      }
    } else {
      for(let i=0;i<5;i++){
        const angle=i*2*Math.PI/5;
        line(x,y,x+Math.sin(angle)*3,y-Math.cos(angle)*3,chrome);
      }
    }
    oval(x,y,truck?2:1,truck?2:1,truck?steel:white);
    r(x-1,y-2,2,1,white);
  }

  // The lifted front tyre casts a separate patch of shadow on the dust.
  poly(rgb(0x875b55),1,68,31,61,126,62,151,66,201,65,207,69,190,73,114,71,68,76,15,76);
  poly(iron,4,70,25,66,103,64,126,68,92,72,48,75,10,74);
  oval(181,69,20,3,iron); oval(137,68,13,2,umber);
  oval(19,60,10,12,black); oval(77,59,9,10,black);
  oval(19,61,8,9,ink); oval(77,59,7,8,ink);
  for (const x of [13,17,21,72,76,80]) r(x,63,2,2,iron);

  // Tow frame and the hydraulic cylinder behind the cab.
  poly(ink,12,51,60,42,110,43,117,51,110,60,37,66,12,62);
  r(72,20,8,28,ink); r(74,21,3,24,rust);
  line(75,19,125,6,iron,2); line(75,18,125,5,chrome);
  line(95,42,109,20,ink,5); line(96,42,109,20,steel,3);
  line(97,42,103,32,clay,3); line(105,28,110,20,white);
  poly(ink,73,38,124,3,131,5,128,12,82,47);
  poly(rust,75,38,124,5,129,8,82,45);
  poly(copper,75,38,124,5,126,7,78,42);
  line(80,35,123,6,gold);
  for(let i=0;i<4;i++)line(96+i*5,25-i*3.4,97+i*5,29-i*3.4,ink,2);
  oval(126,8,5,5,ink); oval(126,8,3,3,steel); r(125,7,2,2,white);
  r(127,10,2,15,ink); r(128,12,unit,10,chrome);
  r(125,22,6,6,ink); r(126,23,4,3,gold);
  line(127,27,127,30,steel,2); line(127,30,131,30,steel,2);
  line(131,30,132,28,chrome,2);

  // Diamond-plate toolbox, winch drum, rear lamps and battered wheel arches.
  poly(umber,65,36,82,33,110,36,114,53,66,57);
  poly(teal,69,37,83,35,108,38,112,49,66,52);
  r(71,37,40,4,ink);
  for(let i=0;i<6;i++)poly(gold,73+i*6,37,77+i*6,37,74+i*6,41,70+i*6,41);
  r(69,43,11,10,navy); r(70,44,9,8,steel); r(71,44,6,1,chrome);
  r(72,46,5,2,ink); r(106,45,6,5,ink);r(108,46,4,2,tail);
  r(109,52,7,4,steel); r(110,52,6,1,chrome);
  r(82,31,9,5,ink); r(83,31,7,4,steel);
  for(let x=84;x<=89;x+=2)r(x,31,1,4,iron);
  poly(rust,78,52,83,44,101,43,107,48,108,54,104,56,81,55);
  poly(umber,81,52,86,47,99,47,105,52,105,56,81,57);
  r(82,49,3,2,clay); r(99,46,3,2,umber); r(90,45,5,1,teal);
  line(79,50,84,44,copper); line(84,44,101,43,cream); line(101,43,106,48,clay);
  r(104,52,2,6,umber);
  wheel(93,59,11,true);

  // Long rounded bonnet, split windscreen and the turned face of the radiator.
  poly(ink,4,53,7,34,14,29,30,27,36,14,45,11,67,11,72,16,75,45,68,58,25,63);
  poly(rust,6,52,8,35,15,30,32,28,38,15,65,13,70,17,73,48,67,56,25,61);
  poly(cream,30,32,37,15,43,12,65,12,70,16,71,32);
  poly(navy,31,30,38,16,64,15,68,18,69,30);
  poly(glass,34,28,39,17,56,17,52,29);
  poly(sky,35,26,39,17,47,17,38,26);
  poly(chrome,49,17,53,17,44,25);
  line(45,17,43,28,ink,2);line(37,27,47,25,navy);
  poly(sky,55,28,58,17,65,17,67,28);
  poly(navy,56,28,63,21,67,20,67,28);
  r(52,30,18,24,sea);r(53,31,16,21,teal);
  r(53,31,16,5,cream);r(65,32,5,2,ink);r(65,32,4,1,chrome);
  r(55,28,2,9,ink);r(50,25,6,6,iron);r(51,25,4,4,chrome);
  poly(teal,9,34,14,30,33,27,53,29,51,47,9,50);
  poly(mint,10,34,15,30,35,28,51,29,31,34);
  line(12,33,31,33,cream);line(32,34,51,31,sea,2);
  for(let x=38;x<51;x+=3)r(x,35,1,5,navy);
  r(6,37,23,18,ink);r(8,38,19,16,chrome);r(9,39,17,14,navy);
  for(let y=40;y<=52;y+=3)r(10,y,15,1,steel);
  r(16,39,2,14,chrome);r(14,40,6,3,rust);r(15,40,4,1,gold);
  r(6,53,25,3,clay);
  for(const x of [6,30]){
    oval(x,45,5,6,umber);oval(x,44,5,5,chrome);oval(x,44,4,4,ink);
    oval(x,44,3,3,bulb);r(x-2,46,4,1,amber);
  }
  poly(ink,1,55,33,56,39,54,38,61,31,64,1,62);
  poly(steel,2,56,32,57,38,55,36,60,31,62,2,60);
  line(2,56,30,57,white);r(11,58,10,5,ink);r(12,59,8,3,gold);
  r(48,55,24,5,steel);r(50,55,22,1,chrome);r(56,58,16,2,iron);
  wheel(41,61,12,true);
  line(30,52,34,46,rust,4);line(34,45,46,44,rust,4);
  line(46,44,52,50,clay,4);r(52,51,3,5,rust);
  line(32,49,35,45,copper);line(35,45,46,44,cream);

  // Sun-bleached enamel, a round salvage badge and exposed oxide at the seams.
  oval(61,43,5,5,sea);oval(61,43,4,4,cream);oval(61,43,3,3,clay);
  line(59,44,63,41,cream);r(61,42,1,3,white);
  for(const [x,y,w] of [[13,34,4],[22,35,3],[35,41,5],[42,40,2],[49,47,3],
    [54,49,6],[59,51,7],[66,47,3],[65,35,4],[72,42,3],[99,41,4],[107,43,2]]) {
    r(x,y,w,2,rust);r(x+1,y-1,Math.max(1,w-2),1,clay);r(x,y+1,2,1,umber);
  }
  poly(umber,34,16,39,11,45,10,66,10,71,14,68,17,36,17);
  poly(cream,35,15,41,11,65,11,70,15);
  r(34,15,35,2,rust);r(36,15,30,1,copper);
  for(const x of [38,45,52])r(x,13,3,2,amber);
  r(72,10,4,23,iron);r(73,11,1,21,chrome);r(72,9,5,3,ink);
  r(73,9,4,1,steel);

  // The beacon, its housing and the light reflected on the roof are the
  // only moving accents. The rope and suspension stay put between frames.
  r(48,9,16,3,ink);r(49,9,14,1,steel);
  poly(umber,50,9,51,4,53,3,60,3,62,5,62,9);
  r(51,5,10,4,lit?lemon:copper);r(53,4,7,2,lit?bulb:gold);
  r(52,5,2,3,lit?bulb:amber);
  if(lit){
    poly(amber,39,6,56,4,71,6,56,8);
    r(50,5,12,3,lemon);r(53,4,6,5,bulb);
    r(55,0,2,10,lemon);r(55,3,2,6,bulb);
    line(48,1,52,4,lemon);line(61,4,65,1,lemon);
    r(46,11,20,1,lemon);r(55,12,8,2,bulb);
  }

  // The roadster pitches up at the front. Its rear tyre remains planted.
  // Leave sky between the boom and the windscreen, and the cockpit open.
  poly(ink,118,36,125,32,151,35,183,42,205,47,204,62,196,66,127,49,118,43);
  poly(wine,119,38,151,36,204,48,202,61,195,64,126,48,119,43);
  poly(ink,145,35,155,25,165,27,180,40,181,44);
  poly(glass,148,35,156,27,165,29,170,39);
  poly(sky,149,35,156,27,160,28,155,36);
  line(155,25,166,27,chrome,2);line(165,27,173,39,ink,2);
  line(165,28,172,38,white);
  for(const [x,y] of [[174,34],[182,36]]){
    r(x,y,6,8,ink);r(x+1,y+1,4,6,clay);r(x+2,y,4,2,cream);
    line(x-2,y+5,x-3,y+10,rust,3);
  }
  poly(red,118,37,127,31,151,34,173,40,189,42,205,48,202,59,124,44);
  poly(paintRed,119,37,127,31,151,34,174,40,191,43,204,48,202,54,125,41);
  poly(coral,121,35,128,31,152,34,172,40,146,36,132,35);
  line(125,33,144,34,white);line(153,36,172,41,coral);
  line(174,41,189,43,black,2);line(184,43,202,48,coral);
  line(124,42,199,58,wine,2);line(143,48,183,57,ink);
  line(149,39,146,49,wine);line(173,43,169,53,wine);
  line(164,43,169,44,ink);r(165,43,3,unit,chrome);
  poly(ink,174,47,184,47,177,54,172,54);
  for(let i=0;i<3;i++)line(173,48+i*2,181-i,49+i*2,coral);
  r(153,35,5,3,ink);r(154,35,4,2,paintRed);
  poly(wine,184,42,189,39,204,42,205,46);
  line(188,40,204,43,paintRed,2);line(190,40,204,43,coral);
  r(199,49,6,6,black);r(201,50,4,3,tail);r(201,50,4,1,amber);
  r(198,59,6,3,iron);r(201,59,4,1,chrome);
  line(119,37,127,38,black,3);r(121,37,6,1,bulb);
  wheel(138,47,8);wheel(189,62,8);
  line(130,42,135,38,red,2);line(135,38,142,39,coral);
  line(181,57,185,53,red,2);line(185,53,193,54,coral);
  // Hook, sling and underlift cradle all meet at the front axle.
  line(112,54,130,49,ink,4);line(113,54,131,49,steel,2);
  line(128,52,134,55,ink,3);line(134,55,144,55,ink,3);
  line(144,55,147,51,ink,2);line(129,52,134,55,gold,2);
  line(134,55,144,55,gold,2);line(144,55,147,51,copper,2);
  line(129,31,120,44,ink,2);line(120,44,129,53,ink,2);
  line(129,31,120,44,chrome);line(120,44,129,53,steel);
  for(let i=0;i<4;i++)r(128-i*2,32+i*3,2,1,white);
}
