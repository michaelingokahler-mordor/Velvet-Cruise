// Snowcap Pass panorama. Run after the shared snow/lake backgrounds and
// before packing Classic and Plus. All three ridges wrap at 640 pixels.
import {PNG} from 'pngjs';
import {writeFileSync} from 'node:fs';

const width=640,height=56,im=new PNG({width,height});
let seed=52;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function dot(x,y,c) {
  if(y<0||y>=height)return;
  im.data.writeUInt32BE(c*256+255,4*(y*width+((x%width)+width)%width));
}
// Coordinates measured down from the top of the panorama. Polygon contours
// can extend across the seam, including the snowfields of the last summit.
function fill(c,pts){
  const n=pts.length;
  for(let y=0;y<height;y++) {
    const xs=[];
    for(let i=0;i<n;i+=2){
      const k=(i+2)%n,x0=pts[i],y0=pts[i+1],x1=pts[k],y1=pts[k+1];
      if((y0<=y)===(y1<=y))continue;
      xs.push(Math.round(x0+(x1-x0)*(y+.5-y0)/(y1-y0)));
    }
    xs.sort((a,b)=>a-b);
    for(let j=0;j<xs.length;j+=2)for(let x=xs[j];x<xs[j+1];x++)dot(x,y,c);
  }
}

// A long, hazy ridge facing the setting sun.
for(let x=0;x<width;x++) {
  const phase=x*2*Math.PI/width;
  const h=Math.round(28+6*Math.sin(phase*6)+3*Math.cos(phase*17)+2*Math.sin(phase*34)+random()*1.8);
  for(let y=h;y<height;y++)
    dot(x,y,y<h+3?0xffd9be:y<h+9?0xe7b4af:0xc795a1);
}

// Three different ridgelines: a hanging glacier, split needles, a shoulder.
const ridges=[
  [0,0,10,18,17,21,24,39,39,43,47,63,60,82,86,100],
  [0,0,15,9,23,26,34,32,41,23,51,48,55,47,62,69,82,76,98,100],
  [0,0,15,26,26,27,42,55,57,51,67,65,75,79,85,81,100,100],
];
function summit(x,y,l,r,shape) {
  const h=height-y;
  const local=(c,pts)=>fill(c,pts.map((v,i)=>i%2?y+v*h/100:x+v*(v<0?l:r)/100));
  const arm=(side,form)=>ridges[form].map((v,i)=>i%2?v:v*side);
  const lit=0xffdabd,white=0xfff2db,rose=0xe7ab9f,lavender=0xb9b0ce;
  const snow=0x9ca5c8,grey=0x73799e,slate=0x565d83;
    local(lavender,[...arm(-1,shape),0,100]);
    local(grey,[...arm(1,(shape+1)%3),0,100]);
    local(lit,[...arm(-1,shape),-60,92,-38,58,-32,61,-22,35,-9,25]);
    local(snow,[0,0,...arm(1,(shape+1)%3),63,86,42,61,34,69,24,47,15,44,8,18]);
  if(shape===1) {
    // Rock spires with a second, lower horn. The sunny face is interrupted
    // where it meets the saddle of the two peaks.
    local(grey,[-29,36,-16,33,-7,14,0,0,-2,19,-9,24,-14,44,-30,65,-49,77]);
    local(white,[-9,15,0,0,-3,19,-10,28,-6,16,-14,28,-18,28]);
    local(rose,[-27,48,-34,61,-40,48,-37,32,-41,24,-15,31]);
    local(slate,[0,9,13,35,10,42,19,80,7,67,0,46,-7,49,-29,84,-20,55,-11,48]);
    local(lavender,[0,9,5,20,7,41,2,34,-1,51,-2,33]);
    local(slate,[-41,23,-34,34,-31,47,-46,71,-40,49]);
  } else if(shape===2) {
    // Flatter sunlit cornice with a wide, blue hanging glacier.
    local(lavender,[-42,55,-28,26,-18,15,-9,15,0,0,14,9,19,16,30,18,40,49,26,41,6,70,-18,71]);
    local(lit,[-34,41,-24,24,-18,15,-9,15,0,0,5,12,17,12,15,22,-4,30,-21,48]);
    local(white,[-24,26,-18,15,-9,15,0,0,5,12,-8,19,-15,19]);
    local(grey,[-23,42,10,21,24,51,9,36,-10,60,0,40,-14,47,-26,68]);
    local(white,[-60,82,-34,49,-32,41,-11,25,-25,41,-24,48,-33,55]);
    local(snow,[-6,61,9,45,19,48,38,61,60,65,57,79,31,76,15,67]);
    local(slate,[-53,85,-20,57,-30,72,-18,69,-4,56,-10,77]);
  } else {
    local(white,[0,0,-8,24,-14,30,-22,52,-19,35,-39,65,-32,59,-42,70,-24,36,-18,34]);
    local(white,[0,0,2,13,-2,28,2,33,-7,65,-6,39,-10,49,-6,21]);
    local(rose,[-17,38,-21,68,-31,85,-24,54,-34,71]);
    local(grey,[-5,36,-9,67,-16,75,-15,66,-28,91,-10,46]);
    local(slate,[6,24,16,50,13,51,27,76,28,90,16,73,3,44]);
    local(lavender,[3,10,17,34,23,36,23,43,39,66,34,63,47,81,23,59,15,40]);
    local(grey,[31,43,48,62,54,75,45,68]);
    local(slate,[0,56,8,70,7,82,22,100,-13,100,-3,81,-6,77]);
  }
  // Short, broken snow tongues sitting above the shadowed rock.
  for(let j=0;j<8;j++){
    const z=42+Math.floor(random()*31),u=Math.floor(random()*z*.55);
    local(j%3?0xc1bdd4:0x858eb4,[u,z,u+4,z+3,u+10,z+16,u+3,z+8]);
  }
}
for(const peak of [[42,15,54,72,2],[145,20,61,59,1],[202,10,66,70,0],
  [269,23,42,46,2],[332,18,64,59,1],[441,12,53,64,1],[510,4,91,97,2],
  [578,22,68,61,0],[626,21,52,43,1],[90,5,71,79,0]])summit(...peak);

for(let x=0;x<width;x++) {
  const a=x*2*Math.PI/width;
  const back=Math.round(41+3*Math.sin(a*7)+4*Math.cos(a*3)+1.2*Math.sin(a*23));
  const front=Math.round(49+3*Math.sin(a*5)-2*Math.cos(a*3));
  for(let y=back;y<height;y++)dot(x,y,y<back+2?0xa197b4:0x777fa3);
  const trees=front-Math.floor(random()*3);
  for(let y=trees;y<height;y++)dot(x,y,y<front?0x455973:y<52?0x526783:y<54?0x889ab6:0xc8d0e4);
}
for(let x=0;x<width;x+=3+Math.floor(random()*4)){
  const a=x*2*Math.PI/width,b=Math.round(49+3*Math.sin(a*5)-2*Math.cos(a*3));
  const size=2+Math.floor(random()*6);
  for(let j=0;j<size;j++)for(let k=-Math.floor(j/3);k<=Math.floor(j/3);k++)
    dot(x+k,b-size+j,k<0?0x687b95:0x394e6d);
}
writeFileSync(new URL('out/far_s12.png',import.meta.url),PNG.sync.write(im));
