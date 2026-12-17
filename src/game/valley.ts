// Death Valley. Distances are local to the start of the valley, except for
// the two exit sites, which follow the gate on their own fork arm.
import { ROAD_W, SPR_S } from './config';
import { cellRand, vnoise } from './terrain';
import type { LandSection } from './landscape';
import type { Seg, Fork } from './track';
import type { ValleySite } from './valley-sites';

export interface ValleyStop {
  kind:ValleySite|'tow'|'fin'|'spire'|'ledge';
  x:number; y:number; width:number; scale:number;
  br?:number;
}
export interface ValleySurface {
  z:number;
  salt:number;
  ledge:number;
  chip:number;
  apron:number;
}
export const TOW_SEGMENT=2680;
const smooth=(t:number)=>{const a=Math.max(0,Math.min(t,1));return a*a*(3-2*a);};
const stretch=(z:number,start:number,end:number,ease:number)=>smooth((z-start)/ease)*smooth((end-z)/ease);
const stops:[number,ValleyStop['kind'],boolean,number,number][]=[
  // z, landmark, right shoulder, artwork width in logical pixels, scale
  [1470,'spire',false,160,6.65],
  [TOW_SEGMENT,'tow',true,208,3.8],
  [3180,'pump',true,208,4.35],
  [4100,'fin',true,160,5.25],
  [4305,'mine',false,172,3.55],
  [5884,'derrick',true,144,4.15],
  [6510,'ledge',false,160,5.55],
];

/** Six contiguous faces, from the hard shoulder to the far ridge. The
 * track can be built incrementally, so no geometry depends on the next road. */
export function carveValley(g:LandSection,z:number,length:number,right:boolean):void {
  const p=g.points,key=right?2722:1938;
  // The right side has no wall. The car can reach x=3.2, so the slope
  // must start beyond the whole drivable shoulder, including parked wrecks.
  if(right)p[0].x=3.21*ROAD_W;
  const base=p[0].x;
  const noise=(step:number,k:number)=>vnoise(z/step,key+k);
  const lip=noise(13,2),chip=noise(4,3);
  const fade=smooth(z/130)*smooth((length-520-z)/230);
  // A cut in the ochre foothills, a long salt basin, two alternating
  // canyon walls. The pass opens completely in front of the route sign.
  const salt=right ? Math.max(stretch(z,930,3650,340),stretch(z,5560,7030,270))
    :Math.max(stretch(z,1650,3430,410),stretch(z,6040,6890,260))*.67;
  const spur=right?Math.max(stretch(z,350,1120,180)*.75,stretch(z,3560,4020,120),stretch(z,4750,5550,225)):
    Math.max(stretch(z,115,725,155),stretch(z,805,1690,235)*.85,stretch(z,3820,4760,175),stretch(z,5180,6120,220)*.86,stretch(z,6400,6880,180)*.54);
  const cliff=spur*(.6+.4*noise(94,8))*fade;
  const relief=(1-salt)*fade;
  const shelf=90+220*noise(66,6);
  const rim=cliff*(3200+1800*noise(47,4)+770*lip+240*chip);
  const layers=relief*(1300+2350*noise(174,1)+570*lip);
  g.cutting=cliff;
  p[1]={x:base+1320-530*cliff+230*lip,h:relief*shelf+rim*.09};
  p[2]={x:base+5400-2680*cliff+980*noise(51,5)+370*lip,h:relief*405+rim};
  p[3]={x:base+10300-3350*cliff+1220*noise(64,7),h:layers*.53+rim*.81};
  p[4]={x:base+18800+3200*noise(105,10),h:layers+rim*.46};
  p[5]={x:base+36400,h:layers*.35};
  g.valley={z,salt,ledge:.24+.29*noise(24,11)+.052*chip,chip,apron:0};
}

// Sit the entire silhouette on one pad. A lip on the outer edge holds the
// mine entrance against a sheer face. The grade remains continuous at both ends.
function place(segs:Seg[],i:number,kind:ValleyStop['kind'],right:boolean,pixels:number,scale:number,br?:number) {
  const width=pixels*scale*SPR_S,dir=right?1:-1;
  if(kind==='fin'||kind==='spire'||kind==='ledge'){
    // The crags sit on a higher bench. Level it across their full width,
    // blending into the mesh on either side, with the scree buried in it.
    const surface=(s:Seg)=>(right?s.landscape!.right:s.landscape!.left)!;
    const q=surface(segs[i]).points,x=q[2].x+width/2+450;
    const h=q[2].h*.68+q[3].h*.32;
    for(let j=i-45;j<=i+45;j++) {
      const p=surface(segs[j]).points,t=smooth((45-Math.abs(j-i))/28);
      for(let k=2;k<=4;k++){
        const x1=k===2?x-width/2-350:k===3?x+width/2+350:x+width/2+6800;
        p[k].x+=(x1-p[k].x)*t;
        if(k<4)p[k].h+=(h-p[k].h)*t;
      }
    }
    segs[i].valleySite={kind,width,scale,x:dir*x/ROAD_W,y:Math.max(0,h-4*scale*SPR_S)};
    return;
  }
  const from=right?3.43*ROAD_W:segs[i].wallOff*ROAD_W+720;
  const front=from-380,back=from+width+390;
  const y=segs[i].y1+(kind==='tow'?48:135);
  for(let j=i-40;j<=i+40;j++) {
    const s=segs[j],g=(right?s.landscape!.right:s.landscape!.left)!,p=g.points;
    const a=smooth((40-Math.abs(j-i))/21);
    g.valley!.apron=a;
    const h=Math.max(0,y-s.y1);
    for(let k=1;k<=5;k++){
      const target=k===1?front:k===2?back:back+[0,0,0,1750,8400,24000][k];
      const top=k<3?h:kind==='mine'&&k===3?Math.max(4700,p[k].h):p[k].h;
      p[k].x+=(target-p[k].x)*a;
      p[k].h+=(top-p[k].h)*a;
    }
  }
  segs[i].valleySite={kind,width,scale,br,x:dir*(from+width/2)/ROAD_W,y:y-segs[i].y1};
}

// Contact is measured at the visible foot or trunk, in logical atlas pixels.
// Crown widths and the empty margin around a sprite are not solid.
const footprints={rock_dark:52,dead_tree:11,skull_post:6,tele_pole:5,wreck:72,sign_left:6,sign_right:6};
type Solid=keyof typeof footprints;
const half=(name:Solid,size:number)=>footprints[name]*size*SPR_S/(2*ROAD_W);
function roadside(s:Seg,name:Solid,right:boolean,x:number,scale:number,flip=false) {
  const hit=half(name,scale);
  if(s.sprites.some(p=>p.x*(right?1:-1)>0)||x-hit<1.405||(!right&&x+hit>s.wallOff))return;
  s.sprites.push({name,x:right?x:-x,scale,hit,flip,y:0});
}

/** Keep the sight lines in front of major sites and both signs open. */
export function* dressValley(segs:Seg[],first:number,end:number):Generator<void>{
  const at=(z:number)=>segs[first+z];
  for(const [z,name,right,width,size] of stops){
    if(first+z+40<end)place(segs,first+z,name,right,width,size);
  }
  yield;
  const clear=(z:number,right:boolean)=>!stops.some(([i,,east])=>east===right&&z>i-132&&z<i+62);
  const lastTree=[-100,-100];
  for(let i=first;i<end;i++) {
    if((i-first)%192===0)yield;
    const s=segs[i],z=i-first;
    for(const p of s.sprites)if(p.name==='sign_left'||p.name==='sign_right'){
      p.hit=half(p.name,p.scale);
      if(p.x<0)p.x=Math.max(p.x,.07-s.wallOff);
    }
    if(s.fork>=0||z<60||z>=end-first-716||Math.abs(z-3510)<36)continue;
    for(const right of [false,true]) {
      if(!clear(z,right))continue;
      const key=right?277:154,dir=right?1:-1,g=(right?s.landscape!.right:s.landscape!.left)!;
      const t=g.valley!,open=t.salt>.45;
      if(right&&(z===237||z===802)){
        roadside(s,z===237?'rock_dark':'wreck',true,z===237?2.16:2.41,z===237?1.9:2);
        continue;
      }
      // Old access line reaches the pump house and leaves the road. A
      // second, shorter line approaches the old workings beyond the canyon.
      if(right&&((z>=2808&&z<3050&&(z-2808)%35===0)||(z>=5430&&z<=5745&&(z-5430)%42===0))){
        const run=z<3200?(z-2808)/242:(z-5430)/315;
        roadside(s,'tele_pole',true,1.77+1.24*run*run,2.38);
        continue;
      }
      if(right&&[1723,3332,4928,6326].includes(z)){
        roadside(s,'wreck',true,2.11+cellRand(z,153)*.51,1.9+cellRand(z,172)*.62,z%2===0);
        continue;
      }
      // A few skeletons mark the dry washes. Leave the hardpan empty.
      const wash=stretch(z,40,630,74)+stretch(z,1330,1800,90)+stretch(z,3580,3930,95)
        +stretch(z,4500,4900,110)+stretch(z,5580,6610,140);
      const n=cellRand(z,key);
      if(!open&&wash>.35&&n<.023&&g.cutting<.66&&z-lastTree[+right]>=22) {
        roadside(s,'dead_tree',right,right?1.72+cellRand(z,key+1)*1.17:1.55,
          1.65+cellRand(z,key+2)*1.32,n<.012);
        lastTree[+right]=z;
      }else if(!open&&n>.987&&n<.9895)roadside(s,'skull_post',right,1.64,1.64);
      else if(n>.94&&n<.963&&!open)roadside(s,'rock_dark',right,right?2.3+cellRand(z,key+4)*.68:1.605,
        1.26+cellRand(z,key+5)*.81,n>.95);
      else if(n>.47&&n<.51&&(!open||n<.475)) {
        const name=n>.506?'tumbleweed':'desert_bush';
        s.sprites.push({name,x:dir*(1.59+.14*cellRand(z,key+29)),scale:1.1+cellRand(z,key+14)*.9,y:0,hit:0,flip:n>.485});
      }
    }
  }
  yield;
  // Keep the contact edge visible at bonnet height. Work back from the
  // last solid so a chain of overlapping props only loses the nearer ones.
  for(let i=end-1;i>=first+3;i--){
    if((i-first)%384===0)yield;
    for(const p of segs[i].sprites){
      if(p.hit<=0||p.y!==0||p.name==='crowd')continue;
      for(let j=i-3;j<i;j++){
        const near=segs[j].sprites;
        for(let k=near.length-1;k>=0;k--){
          const q=near[k];
          if(q.y===0&&Math.abs(q.x-p.x)<.25&&
            (q.name==='desert_bush'||q.name==='tumbleweed'||q.name==='dead_tree'||q.name==='rock_dark'))
            near.splice(k,1);
        }
      }
    }
  }
  yield;
  // Stagger the washes on opposite sides and bury the lower rock edge.
  for(const right of [false,true]) {
    const key=right?1732:1922,dir=right?1:-1;
    for(let i=0;i<end-first-740;i+=46){
      if(i%736===0)yield;
      const z=i+Math.floor(cellRand(i,key)*34);
      if(z<45||!clear(z,right)||Math.abs(z-3510)<48)continue;
      const s=at(z),g=(right?s.landscape!.right:s.landscape!.left)!;
      if(g.valley!.salt>.5||g.cutting>.32||cellRand(i,key+2)<.33)continue;
      const tree=cellRand(i,key+4)<.37;
      const band=tree?2:1,lo=g.points[band],hi=g.points[band+1];
      if(Math.abs(hi.h-lo.h)>(tree?480:170))continue;
      const x=lo.x+(hi.x-lo.x)*.5,scale=tree?2.5+cellRand(i,key+5)*1.9:2+cellRand(i,key+3)*1.9;
      const y=tree?(lo.h+hi.h)/2:Math.min(lo.h,hi.h)-3*scale*SPR_S;
      s.sprites.unshift({name:tree?'dead_tree':'rock_dark',x:dir*x/ROAD_W,y,scale,flip:i%4===0,hit:0});
    }
  }
}

/** On the shared fork the incoming stage is still the Painted Desert.
 * The two exits are decorated before the driver decides which way to go. */
export function valleyFork(segs:Seg[],f:Fork):void {
  if(f.left===9) {
    // Clear the last sightline in the desert. Keep the snow arm intact.
    for(let i=f.start-435;i<f.end;i++){
      const s=segs[i];
      if(i<f.start-268 || (i>=f.start&&i<f.gate) || i>=f.gate+12){
        s.sprites=s.sprites.filter(p=>{
          if(p.x>=0||p.br===1||p.name==='crowd'||p.name==='gate'||p.name.startsWith('sign_'))return true;
          if(i>=f.gate+12)return p.br!==-1;
          return !['mesa_rock','saguaro','gas_station'].includes(p.name);
        });
      }
    }
  } else {
    place(segs,f.gate+127,'garage',false,208,3.65,-1);
    place(segs,f.gate+146,'mill',true,216,3.95,1);
  }
}
