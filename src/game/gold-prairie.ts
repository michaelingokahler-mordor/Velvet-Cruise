import { FB, halve, rgb, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { GATE_POST_INSET } from './gold-country';
import type { PrairieArt } from './gold-rush';

// Small foreground vignettes specific to the journey into town.
const sizes={welcome:[160,98],herd:[320,36],ranch:[224,128],corral:[192,88],gate:[136,48]};
const cache=new Map<string,Spr>();
const [ink,plum,oxblood,rust,hide,pine,buff,sun,ivory,slate,blue,dust,grass]=[
  0x321f31,0x552d39,0x812d33,0xb74732,0xc5653c,0x875041,0xe29b55,
  0xffc767,0xffedb9,0x37334a,0x55516a,0x9d5643,0x8e7037,
].map(rgb);

export function prairieArt(kind:PrairieArt,density:1|2):Spr {
  return paint(kind,density,4);
}

export function cattleArt(variant:number,density:1|2):Spr {
  return paint('herd',density,variant&3);
}

export function ranchGate(density:1|2):Spr {
  return paint('gate',density,0);
}

function paint(kind:PrairieArt|'gate',density:1|2,variant:number):Spr {
  const key=kind+density+'-'+variant,prev=cache.get(key);
  if(prev)return prev;
  const [w,h]=sizes[kind],fb=new FB(w*density,h*density),s=new ScaledSurface(fb,density);
  const r=(x:number,y:number,a:number,b:number,c:number)=>s.rect(x,y,a,b,c);
  // The framebuffer's fast terrain fill assumes a convex polygon. Here
  // several shapes (horns, cut timber and the gable) need concave cuts.
  const p=(c:number,...xy:number[])=>{
    for(let y=0;y<fb.h;y++){
      const row=(y+.5)/density,xs:number[]=[];
      for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2){
        const a=xy[i+1],b=xy[j+1];
        if((a>row)!==(b>row))xs.push(xy[i]+(row-a)*(xy[j]-xy[i])/(b-a));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2){
        const x=Math.ceil(xs[i]*density-.5);
        fb.rect(x,y,Math.ceil(xs[i+1]*density-.5)-x,1,c);
      }
    }
  };
  const beam=(x:number,y:number,u:number,v:number,t:number,c:number)=>{
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy),a=t*dy/len,b=-t*dx/len;
    p(c,x,y,u,v,u+a,v+b,x+a,y+b);
  };
  const weeds=(x:number,y:number)=>{
    p(grass,x-11,y,x-5,y-2,x-8,y-9,x-1,y-4,x+2,y-14,x+4,y-4,x+12,y-8,x+6,y,x,y+1);
    beam(x-2,y-1,x-5,y-6,1,sun);beam(x+2,y-2,x+7,y-7,1,buff);
    r(x-13,y,8,1,pine);r(x+8,y-1,6,1,buff);
  };
  const post=(x:number,y:number,n:number)=>{
    r(x,y-n,7,n,ink);r(x+1,y-n,3,n-1,pine);r(x+1,y-n,1,n-3,buff);
    r(x,y-n,6,2,sun);r(x+2,y-n+5,2,2,ink);
  };
  const ground=(x:number,y:number,n:number)=>{
    p(dust,x,y-2,x+n*.19,y-5,x+n*.74,y-5,x+n,y-2,x+n*.88,y,x+n*.16,y);
    r(x+Math.floor(n/5),y-3,Math.floor(n*.6),2,plum);
  };
  const star=(x:number,y:number,d:number)=>{
    const a:number[]=[];
    for(let i=0;i<10;i++){
      const t=i*Math.PI/5-Math.PI/2,k=d*(i%2?.44:1);
      a.push(x+Math.cos(t)*k,y+Math.sin(t)*k);
    }
    p(sun,...a);p(ivory,x,y-d,x,y,x-.42*d,y-.15*d);
    p(hide,x,y,x+.38*d,y+.12*d,x+.58*d,y+.81*d);
  };
  if(kind==='welcome'){
    ground(2,98,154);post(28,96,81);post(124,96,81);
    for(const x of [30,125]){
      beam(x+1,83,x-18,57,6,ink);beam(x+2,83,x-17,57,3,pine);
      beam(x+4,82,x+24,56,-5,ink);beam(x+4,82,x+24,56,-2,hide);
    }
    p(ink,5,21,49,17,58,8,70,7,80,2,91,7,102,8,111,17,155,21,155,65,112,68,85,76,51,68,5,65);
    p(hide,8,23,52,19,62,11,72,10,80,6,89,10,101,12,109,20,152,23,152,62,107,65,84,72,52,65,8,62);
    p(plum,11,26,54,22,63,14,80,10,100,15,108,23,149,26,149,59,107,62,84,69,55,62,11,59);
    for(const y of [31,40,49,58])r(12,y,136,1,ink);
    for(const x of [12,145])for(const y of [27,54])r(x,y,2,2,sun);
    star(80,21,13);
    const letters:Record<string,string>={
      G:'01111 10000 10000 10111 10001 10001 01111',O:'01110 10001 10001 10001 10001 10001 01110',
      L:'10000 10000 10000 10000 10000 10000 11111',D:'11110 10001 10001 10001 10001 10001 11110',
      R:'11110 10001 10001 11110 10100 10010 10001',U:'10001 10001 10001 10001 10001 10001 01110',
      S:'01111 10000 10000 01110 00001 00001 11110',H:'10001 10001 10001 11111 10001 10001 10001',
    };
    let x=19;
    for(const c of 'GOLD RUSH'){
      if(c===' '){x+=10;continue;}
      letters[c].split(' ').forEach((row,j)=>[...row].forEach((v,i)=>{
        if(v==='1')r(x+i*2.4,34+j*3,2.55,3,j<3?ivory:sun);
      }));
      x+=14;
    }
    r(55,59,50,2,buff);star(80,61,6);
    weeds(22,96);weeds(137,96);
  }
  // Hooves share the same ground plane across a group. The centre of each
  // animal is the middle of its footprint, with its head facing right locally.
  type Animal=[x:number,coat:number,left:boolean,grazing:boolean,scale:number];
  function steer([x,coat,left,low,k]:Animal,y:number){
    const u=(a:number)=>x+(left?-a:a)*k;
    const poly=(c:number,...a:number[])=>p(c,...a.map((v,i)=>i%2?y+v*k:u(v)));
    const block=(a:number,b:number,w:number,h:number,c:number)=>
      r(Math.min(u(a),u(a+w)),y+b*k,Math.max(w*k,1/density),Math.max(h*k,1/density),c);
    const [dark,body,light]=[
      [plum,pine,hide],[pine,rgb(0xe4c89e),rgb(0xfff0cc)],
      [plum,rgb(0xa94729),rgb(0xe08043)],[ink,rgb(0x653437),rgb(0x94513a)],
    ][coat];
    const calf=k<.8;
    poly(dust,-24,-1,-17,-4,12,-4,24,-1,18,1,-17,1);
    r(Math.round(x-15*k),y,Math.round(30*k),1,dust);
    poly(plum,-22,-1,-13,-3,13,-3,20,0,-12,0);
    // Tail follows the curve of the haunch. The near hock bends back
    // and the cloven hoof angles forward instead of ending in a straight peg.
    poly(dark,-19,-25,-22,-22,-23,-13,-25,-9,-24,-6,-22,-8,-21,-14,-19,-22);
    function leg(a:number,b:number,c:number,near:boolean){
      poly(ink,a-3,-16,a+3,-16,b+1,-8,c+1,-3,c+3,-1,c+3,0,c-2,0,c-1,-4,b-2,-8);
      poly(near?body:dark,a-2,-16,a+2,-16,b+1,-9,c,-3,c-1,-3,b-1,-8);
      if(near)block(c-1,-5,2,3,coat===1?ivory:light);
      block(c-2,-1,6,1,ink);
    }
    leg(-13,-12,-10,false);leg(6,5,4,false);
    poly(ink,-21,-22,-19,-26,-13,-27,-4,-26,7,-27,13,-26,17,-20,14,-13,9,-10,-2,-10,-13,-12,-18,-10,-21,-16);
    poly(dark,-20,-22,-18,-25,-12,-26,0,-25,11,-26,16,-20,12,-12,2,-11,-11,-13,-17,-11,-20,-15);
    poly(body,-20,-22,-18,-25,-11,-26,-4,-25,8,-26,13,-23,14,-17,10,-13,1,-13,-9,-15,-17,-13,-20,-17);
    poly(light,-19,-24,-14,-26,-2,-25,6,-26,12,-25,7,-23,-6,-23,-13,-24,-19,-21);
    leg(-17,-18,-17,true);leg(11,10,11,true);
    poly(body,-20,-21,-14,-22,-12,-17,-16,-11,-19,-12);
    poly(body,7,-20,13,-22,14,-15,11,-10,8,-13);
    if(coat===0){
      poly(ivory,-13,-25,-8,-25,-7,-22,-4,-21,-5,-16,-9,-18,-11,-16,-13,-19);
      poly(ivory,1,-26,8,-26,6,-22,3,-20,0,-21);
      block(-1,-16,3,2,ivory);
    }else if(coat===3){
      poly(ivory,-8,-25,0,-25,5,-26,4,-21,1,-18,-2,-16,-4,-20,-9,-21);
      block(-13,-21,3,2,ivory);block(-10,-16,2,2,ivory);
      block(10,-6,2,3,ivory);
    }else if(coat===1){
      poly(pine,-20,-21,-17,-25,-12,-25,-11,-21,-14,-18,-16,-16,-20,-18);
      poly(hide,-5,-25,1,-25,3,-22,1,-18,-4,-20);
      poly(pine,6,-25,11,-25,14,-20,11,-16,8,-18);
    }else{
      poly(light,-17,-22,-12,-24,-6,-23,-13,-21,-16,-17);block(5,-16,4,1,dark);
    }
    const a=low?20:17,b=low?-12:-24;
    poly(dark,7,-25,13,-26,a+3,b-1,a-2,b+6,10,-12,8,-17);
    poly(body,9,-25,13,-25,a+2,b,a-2,b+4,11,-15);
    // Longhorns sweep out from either side of the poll. Calves have
    // pointed ears in place of the adult rack.
    if(!calf){
      poly(plum,a-12,b-6,a-8,b-3,a,b-2,a+7,b-4,a+9,b-7,a+9,b-2,a,b+1,a-9,b-1);
      poly(ivory,a-12,b-8,a-9,b-5,a-6,b-4,a,b-3,a+7,b-5,a+9,b-8,a+9,b-4,a+7,b-3,a,b-1,a-8,b-2,a-11,b-4);
    }
    poly(dark,a-5,b-1,a-9,b-2,a-7,b+2,a-4,b+2,a,b+6,a+6,b+1,a+8,b-2,a+3,b-1);
    poly(ink,a-5,b,a-3,b-3,a+4,b-3,a+5,b+2,a+4,b+8,a,b+9,a-3,b+6);
    poly(coat===1?hide:ivory,a-4,b,a-2,b-2,a+3,b-2,a+4,b+2,a+3,b+7,a,b+7,a-2,b+4);
    poly(coat===1?ivory:buff,a-2,b-2,a+1,b-2,a+2,b+5,a,b+5);
    block(a-3,b+1,2,1,ink);block(a+3,b+1,1,1,ink);
    block(a-1,b+5,6,4,plum);block(a,b+5,4,2,buff);block(a+1,b+6,1,1,ink);
  }
  function tuft(x:number,y:number,n:number){
    p(pine,x-6,y-1,x+6,y-2,x+7,y,x-5,y);
    p(grass,x-4,y-1,x-5,y-n,x-2,y-4,x,y-n-2,x+2,y-3,x+5,y-n,x+3,y-1);
    beam(x,y-2,x+3,y-n,1,buff);r(x-3,y-4,1,2,sun);
  }
  if(kind==='herd'){
    const groups:Animal[][]=[
      [[27,1,false,true,.96],[82,3,true,false,.96],[158,2,false,false,1],[202,1,true,true,.63],[281,0,true,true,.99]],
      [[34,2,true,false,1.02],[96,3,true,true,.67],[156,1,false,true,.98],[245,0,false,false,.96],[295,2,true,false,.61]],
      [[24,0,false,true,.92],[78,2,false,false,1],[121,1,true,false,.6],[163,3,true,false,.96],[226,1,false,true,.96],[287,2,true,true,1]],
      [[36,3,true,true,.98],[109,2,false,true,.65],[159,0,true,false,1.02],[262,1,true,false,.95]],
      [[32,2,false,true,.98],[103,0,true,false,1],[158,1,false,false,.97],[211,2,false,true,.65],[279,3,false,false,1.02]],
    ];
    for(const animal of groups[variant])steer(animal,h-1);
    for(const a of [[114,243],[66,201],[50,195],[78,211],[65,243]][variant])tuft(a,h,5+a%3);
  }
  if(kind==='ranch'){
    ground(2,127,219);
    // Corrugated silo and its external ladder.
    r(162,32,41,88,ink);r(165,32,36,86,blue);r(166,32,9,83,buff);
    r(176,32,8,83,pine);r(194,32,6,83,slate);
    for(let y=42;y<117;y+=12){r(164,y,37,2,slate);r(165,y,12,1,ivory);}
    p(ink,159,36,162,28,173,16,182,12,195,17,203,28,206,36);
    p(blue,162,32,170,23,181,15,194,20,202,32);
    p(sun,162,32,170,22,181,15,175,25,172,32);
    r(190,32,2,84,ink);r(199,32,2,84,ink);
    for(let y=34;y<116;y+=6)r(190,y,10,1,ink);
    r(94,57,72,62,ink);r(95,65,69,52,oxblood);
    for(let x=102;x<164;x+=7)r(x,65,2,52,plum);
    p(ink,10,78,25,42,59,24,128,24,151,38,172,75,84,80);
    p(slate,25,67,61,27,127,27,149,41,166,71,82,72);
    p(blue,65,28,128,28,149,41,94,42);r(61,26,68,2,sun);
    for(let i=0;i<7;i++)beam(93+i*9,43,107+i*9,70,2,ink);
    p(ink,10,78,24,41,59,24,93,42,111,78,105,79,105,123,15,123,15,78);
    p(rust,18,73,28,45,59,29,91,46,102,73,102,120,18,120);
    for(let x=23;x<99;x+=7)r(x,72,2,45,oxblood);
    p(ivory,9,78,24,41,59,24,95,42,110,77,105,77,91,46,59,30,28,46,14,79);
    r(17,69,86,4,buff);r(19,72,4,48,buff);r(97,72,4,48,buff);
    r(46,45,27,20,plum);r(49,48,21,15,ink);r(50,49,9,12,sun);
    r(60,48,2,15,pine);r(49,54,22,2,pine);
    r(32,77,54,44,ink);r(35,80,21,39,oxblood);r(64,80,19,39,oxblood);
    for(const x of [35,64]){beam(x,82,x+18,118,3,buff);beam(x,118,x+18,82,-3,buff);}
    for(const x of [116,141]){r(x,84,16,17,ink);r(x+2,86,12,12,sun);r(x+7,85,2,15,plum);r(x,91,15,2,plum);}
    weeds(13,123);weeds(159,119);weeds(196,123);
  }
  if(kind==='corral'||kind==='gate'){
    const portal=kind==='corral';
    const left=GATE_POST_INSET-3.5,right=w-GATE_POST_INSET-3.5;
    // Rough split timbers, paired leaves and a short cast shadow on the soil.
    const timber=(x:number,y:number,a:number,b:number,t:number)=>{
      if(x>a){timber(a,b,x,y,t);return;}
      beam(x,y,a,b,t,ink);beam(x,y-1,a,b-1,t-1,pine);
      beam(x,y-t+1,a,b-t+1,1,buff);
    };
    const upright=(x:number,y:number,n:number)=>{
      post(x,y,n);r(x+1,y-n+3,1,n-6,hide);r(x+4,y-n+6,1,7,plum);
      r(x+2,y-n+9,1,4,plum);r(x+2,y-9,3,2,plum);
      r(x-1,y-5,9,4,plum);r(x-1,y-5,8,1,hide);
    };
    const leaf=(x:number,y:number,a:number,b:number)=>{
      timber(x,y-3,a,b-24,4);timber(x,y-24,a,b-3,4);
      timber(x,y-24,a,b-24,5);timber(x,y-3,a,b-3,5);
      for(const [u,v] of [[x,y],[a-4,b]]){
        r(u,v-27,4,23,pine);r(u,v-26,1,20,buff);
        for(const z of [v-27,v-7]){r(u-1,z,6,3,ink);r(u+1,z,2,1,ivory);}
      }
    };
    if(portal){
      p(dust,2,84,21,79,159,79,190,84,180,88,9,88);
      r(11,84,166,2,plum);
      // The cattle stand just inside the entrance, behind a slack rope.
      steer([65,2,false,true,.92],81);steer([124,0,true,false,.99],83);
      for(const x of [left,150])leaf(x,85,x+35,85);
      for(const x of [left,right])upright(x,87,39);
      p(plum,38,69,67,73,96,74,127,73,154,69,154,72,127,76,96,77,67,76,38,72);
      p(buff,38,69,67,73,96,74,127,73,154,69,154,70,127,74,96,75,67,74,38,70);
      for(const x of [35,150])upright(x,86,77);
      timber(40,42,66,21,5);timber(127,21,151,42,5);
      timber(27,22,166,22,11);r(30,13,135,2,hide);
      for(const x of [35,151]){r(x,14,6,6,plum);r(x+2,15,2,2,sun);}
      p(ink,78,8,96,1,113,8,113,23,96,33,78,23);
      p(pine,80,9,96,3,111,9,111,22,96,31,80,22);
      p(plum,82,10,96,5,109,10,109,21,96,29,82,21);
      star(96,17,11);tuft(23,88,6);tuft(163,88,7);
    }else{
      p(dust,2,45,12,41,127,41,135,45,128,48,53,48,6,47);
      p(plum,5,45,12,43,125,43,131,46,99,47,45,46);
      leaf(12,45,66,45);leaf(70,45,124,45);
      upright(left,47,41);upright(right,47,42);
      r(60,22,16,3,ink);r(61,22,12,1,ivory);
      r(66,23,4,6,plum);r(67,24,2,3,sun);
      tuft(17,47,6);tuft(114,48,7);
    }
  }
  const spr:Spr={w:fb.w,h:fb.h,data:fb.data,density};
  spr.mip=halve(spr);spr.mip.mip=halve(spr.mip);
  cache.set(key,spr);
  return spr;
}
