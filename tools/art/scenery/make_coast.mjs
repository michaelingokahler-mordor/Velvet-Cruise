// Original pixel motifs for Surfside and Twilight Bay. Run with node, then use
// the normal Classic packer, native_art.py --all and the Plus release packer.
import {PNG} from 'pngjs';
import {writeFileSync} from 'node:fs';

const ink=0x302336, wood=0x743e40, cedar=0xb56748, sun=0xffce88, cream=0xffefd0;
const stucco=0xe7c4ac, shade=0xb18587, dark=0x59394e, glass=0x263552;
const amber=0xffb450, light=0xffe994;
function motif(name,w,h,paint) {
  const png=new PNG({width:w,height:h});
  const rect=(x,y,width,height,color)=>{
    if(x<0||y<0||x+width>w||y+height>h)throw Error('Bounds '+name);
    for(let i=y;i<y+height;i++) for(let j=x;j<x+width;j++)
      png.data.writeUInt32BE(color*256+255,(i*w+j)*4);
  };
  paint(rect);
  writeFileSync(new URL('out/'+name+'.png',import.meta.url),PNG.sync.write(png));
}

function garden(r,x,y) {
  for(const [a,b,size] of [[0,3,7],[4,0,9],[10,4,6]]) {
    r(x+a,y+b,size,10-b,0x243b3b);
    r(x+a+1,y+b,size-1,6,0x436440);
    r(x+a+3,y+b,size-3,3,0x82934b);
    r(x+a+size-2,y+b,2,2,0xd4bf59);
  }
}

// Recessed windows, iron balcony and staggered clay roof courses.
function villa(r,tower) {
  const roof=(x,y,w,h)=>{
    r(x,y+h,w,3,dark);
    for(let j=0;j<h;j++) {
      const cut=h-j;
      r(x+cut,y+j,w-2*cut,1,j%4===3?wood:cedar);
      r(x+w-cut-6,y+j,6,1,j%4===3?cedar:sun);
      for(let i=x+cut+3;i<x+w-cut-6;i+=5)r(i,y+j,1,1,wood);
    }
    r(x+h,y,w-2*h,1,sun);
    r(x+2,y+h,w-3,1,wood);
  };
  const wall=(x,y,w,h)=>{
    r(x,y,w,h,dark);r(x+1,y,w-1,h-2,shade);
    r(x+Math.floor(w/4),y,w-Math.floor(w/4),h-2,stucco);
    r(x+w-2,y,2,h-2,cream);r(x+1,y,w-1,3,shade);
  };
  const window=(x,y,pane,h,lit)=>{
    r(x-1,y-2,pane*5+3,h+3,shade);
    r(x,y-1,pane*5+1,h+1,ink);
    for(let i=0;i<pane;i++){
      const left=x+i*5+1;
      r(left,y,4,h-1,lit?amber:glass);
      r(left+1,y+1,3,h-4,lit?light:0x435476);
    }
    r(x-1,y+h,pane*5+3,1,cream);
  };
  const balcony=(x,y,w)=>{
    r(x,y,w,1,ink);
    for(let i=x+1;i<x+w;i+=4)r(i,y,1,6,dark);
    r(x-1,y+6,w+2,4,wood);r(x-1,y+6,w+2,2,cream);
  };
  r(3,72,90,8,ink);r(3,72,90,5,shade);r(4,72,89,2,cream);
  if(tower) {
    wall(41,32,49,41);roof(38,23,55,10);
    window(57,42,5,18,true);balcony(52,55,36);
    r(61,62,20,10,dark);r(64,62,14,10,wood);
    wall(7,19,45,54);roof(3,3,53,15);
    window(12,28,1,12,false);window(24,28,2,13,true);window(39,28,1,13,true);
    balcony(18,36,32);
    window(13,54,1,11,false);window(24,54,4,13,false);
  } else {
    wall(30,21,59,52);roof(27,10,65,11);
    window(39,29,2,13,false);window(56,29,4,13,true);
    balcony(51,37,35);
    window(70,53,2,14,true);
    r(50,50,15,22,wood);r(52,51,11,21,dark);
    r(54,52,7,17,amber);r(55,52,5,13,light);
    wall(6,43,41,30);r(5,42,42,3,wood);r(5,41,42,2,cream);
    window(10,52,2,12,false);window(24,52,3,12,true);
    balcony(7,34,37);
  }
  const door=tower?71:57;
  for(let i=0;i<3;i++) {
    r(door-9-i*2,71+i*3,18+i*4,3,dark);
    r(door-9-i*2,71+i*3,18+i*4,1,sun);
  }
  garden(r,0,68);garden(r,80,68);
}

function awning(r,x,y,w,c1,c2) {
  const n=w/8;
  for(let j=0;j<10;j++) {
    const left=x+5-Math.floor(j*.6);
    for(let i=0;i<n;i++)r(left+i*8,y+j,8,1,i%2?cream:c1);
  }
  for(let i=0;i<n;i++) {
    r(x+i*8,y+10,8,3,i%2?sun:c2);
    r(x+i*8+1,y+13,6,1,dark);
  }
}
function rail(r,x,y,n) {
  r(x,y+3,n*8+3,3,wood);r(x,y+3,n*8+3,1,sun);
  r(x,y+9,n*8+3,2,wood);
  for(let i=0;i<=n;i++) {
    r(x+i*8,y,3,16,wood);r(x+i*8+1,y,2,15,cedar);
    r(x+i*8,y,3,2,cream);
  }
}
function bar(r,blue) {
  const main=blue?0x28ada6:0xf06a4b, deep=blue?0x206276:0xb23946;
  r(8,16,87,43,ink);r(10,18,84,40,deep);
  for(let x=12;x<92;x+=6)r(x,18,5,39,main);
  r(11,20,2,36,cream);r(88,19,5,38,sun);
  for(let y=0;y<14;y++) {
    const cut=14-y;
    r(4+cut,4+y,96-cut*2,1,y%4===3?wood:cedar);
    for(let x=7+cut;x<98-cut;x+=5)r(x,4+y,2,1,y%4===3?cedar:sun);
  }
  r(4,18,96,3,wood);r(4,18,96,1,cream);
  r(18,20,65,25,ink);r(22,28,58,14,dark);
  r(21,35,60,2,wood);r(21,27,60,7,ink);
  for(let x=25;x<74;x+=7) {
    r(x,31,3,4,x%3?main:sun);r(x+1,29,1,3,cream);
  }
  for(const x of [25,40,66]){r(x,38,5,4,cream);r(x,38,5,1,sun);}
  r(15,42,71,5,wood);r(15,42,71,2,sun);
  awning(r,13,17,72,blue?0xf25646:0x209d9d,blue?0xb23946:0x206276);
  r(2,57,100,7,wood);r(2,57,100,2,sun);
  r(33,59,31,2,cedar);r(30,62,37,2,cedar);
  rail(r,3,45,3);rail(r,73,45,3);
  for(const x of [33,52,63]) {
    r(x+3,49,2,8,ink);r(x,48,8,3,wood);r(x,48,8,1,cream);
  }
  if(blue)garden(r,87,53);else garden(r,0,53);
}

motif('cove_villa_tower_lit',96,80,r=>villa(r,true));
motif('cove_villa_loggia_lit',96,80,r=>villa(r,false));
motif('shack_veranda',104,64,r=>bar(r,false));
motif('shack_lagoon',104,64,r=>bar(r,true));
motif('beach_rail',52,18,r=>rail(r,0,2,6));
