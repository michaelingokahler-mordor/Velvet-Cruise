// Alpine scenery is independent of the road generator, grip and timers.
import { mix, rgb, type Col } from '../core/fb';
import { cellRand, vnoise } from './terrain';
import type { LandSection } from './landscape';
import type { Seg, SprInst } from './track';

export interface SnowSection {
  cap:number; toe:number;
  shelf:number; drift:number; shade:number; seam:number;
}

/** Keep the warnings in front of the tree and marker line. */
export function spaceSnowSigns(segs:Seg[],first:number,end:number):void {
  if(first+1350>=end)return;
  const at=(z:number)=>segs[first+z].sprites;
  const shift=(z:number,p:SprInst,to:number)=>{
    at(z).splice(at(z).indexOf(p),1);
    segs[first+to].sprites=[...at(to),p];
  };
  // Move the whole prop along the same verge. Use gaps between existing
  // obstacles and keep at least five segments between snow markers.
  const clear=(side:-1|1,from:number,to:number,start:number,stop:number)=>{
    const step=start<stop?1:-1;
    for(let i=from;i<=to;i++)for(const p of at(i).slice()){
      if(p.x*side<=0||!p.hit)continue;
      const pole=p.name==='snow_pole';
      if(!pole&&p.name!=='snow_pine'&&p.name!=='snow_fir')continue;
      for(let z=start;z!==stop;z+=step){
        if(at(z).some(q=>q.x*side>0&&q.y===0))continue;
        if([z-1,z+1].some(j=>at(j).some(q=>q.x*side>0&&q.hit)))continue;
        if(pole&&segs.slice(first+z-4,first+z+5).some(s=>
          s.sprites.some(q=>q.name==='snow_pole'&&q.x*side>0)))continue;
        shift(i,p,z);
        break;
      }
    }
  };
  if(at(38).some(p=>p.name==='sign_right'))clear(-1,17,38,43,77);

  // The left ice warning now stands midway between the first two
  // bend markers. The other two ice warnings keep their original lead.
  const ice=at(1289).find(p=>p.name==='ice_sign'&&p.x<0);
  if(ice&&at(1289).some(p=>p.name==='sign_right')){
    shift(1289,ice,1269);
    clear(-1,1225,1249,1218,1170);
    clear(-1,1255,1289,1294,1321);
    clear(1,1277,1289,1294,1320);
  }

  // Where a tree or a marker masks a warning, align the foot of the post
  // with the normal verge clearance (1.18 + .22). Leave signs already on
  // the road side of the snow poles and signs with open views in place.
  for(let i=first;i<end;i++)for(const p of segs[i].sprites){
    if((p.name!=='ice_sign'&&!p.name.startsWith('sign_'))||Math.abs(p.x)<=1.5)continue;
    const side=Math.sign(p.x);
    for(let j=i;j>=Math.max(first,i-16);j--){
      if(segs[j].sprites.some(q=>q.hit&&q.x*side>0&&
        (q.name==='snow_pole'||q.name==='snow_fir'||q.name==='snow_pine'||q.name==='snow_dead_tree'))){
        p.x=side*(1.4+p.hit);
        break;
      }
    }
  }
}

// Straight facets between knots, combined with slower variations of the
// mountainside. Both projected ends of each slice share these coordinates.
export function carveSnow(section:LandSection, i:number, seed:number, fade:number):void {
  const {points:p,cutting}=section;
  const edge=(step:number,key:number)=>{
    const u=i/step,j=Math.floor(u);
    return cellRand(j,seed+key)*(1-u+j)+cellRand(j+1,seed+key)*(u-j);
  };
  const crest=edge(17,930), notch=edge(6,931), rough=edge(32,932);
  const relief=.6*crest+.4*rough;
  const ravine=Math.max(0,1-Math.abs(crest-.25)*6);
  p[1].h*=.66+.60*relief-.22*ravine;
  p[1].x+=cutting*(430*rough+190*notch-220);
  // Lower the far shoulder opposite a crag. Preserve a clear view over
  // the valley floor in the open sections.
  const height=.30+.42*vnoise(i/230,seed+933)+.25*cutting;
  p[3].h*=height;
  p[4].h*=height*(.84+.27*edge(44,934));
  p[5].h*=height;
  section.snow={
    cap:.50+.21*relief+.18*notch-.16*ravine,
    toe:.06+.14*edge(11,935),
    shelf:.28+.25*rough+.11*notch,
    drift:fade*(.2+.63*edge(23,936)+.17*notch),
    seam:edge(5,938),
    shade:.68*edge(13,937)+.32*notch,
  };
}

const powder=rgb(0xfff8ef), snow=rgb(0xe4efff), shadow=rgb(0x9caed0);
const shale=rgb(0x666984), deep=rgb(0x434d70), facing=rgb(0x85829a), lip=rgb(0xbfcde5);
type Band=(k:number,u0:number,u1:number,v0:number,v1:number,c:Col)=>void;

/** Draw the sun-facing slabs, recesses and scalloped snow cover on the
 * actual cutting. Widths and heights follow the same mesh as the trees. */
export function snowFace(a:LandSection,b:LandSection,right:boolean,band:Band,projected:number):void {
  const u=a.snow!,v=b.snow!;
  const amount=Math.max(a.cutting,b.cutting);
  const lit=right?snow:powder;
  const base=right?lip:shadow;
  if(amount<=.12||a.plot||b.plot) {
    band(0,0,1,0,1,base);
    band(0,u.cap*.62,1,v.cap*.62,1,lit);
    return;
  }
  const face=mix(shale,facing,Math.min(1,(right ? .08 : .22)+u.shade*.76));
  const strength=Math.min(1,(amount-.12)*3.1);
  band(0,0,1,0,1,mix(base,face,strength));
  // Fan out the cap as the rock thins to a snow-covered slope.
  const capA=u.cap*(.62+.38*strength),capB=v.cap*(.62+.38*strength);
  if(projected>12) {
    // Short, steep fractures break up the horizontal ledges.
    const crack=(k:SnowSection)=>Math.max(0,k.seam-.34)*.23*strength;
    const wa=crack(u),wb=crack(v);
    if(wa+wb>0) {
      const ca=.13+u.seam*.43,cb=.13+v.seam*.43;
      band(0,ca-wa*1.6,ca+wa,cb-wb*1.6,cb+wb,mix(face,deep,.68));
      band(0,ca+wa*.5,ca+wa,cb+wb*.5,cb+wb,mix(face,lip,.32));
    }
  }
  if(projected>5) {
    const slab=(k:SnowSection)=>Math.max(0,k.shade-.30)*.53*strength;
    const wa=slab(u),wb=slab(v);
    if(wa+wb>0) {
      band(0,u.shelf-wa*.6,u.shelf+wa,v.shelf-wb*.6,v.shelf+wb,deep);
      band(0,u.shelf+wa*.55,u.shelf+wa,v.shelf+wb*.55,v.shelf+wb,shale);
    }
    const ledge=(k:SnowSection)=>Math.max(0,.69-k.shade)*.21*strength;
    const la=ledge(u),lb=ledge(v);
    if(la+lb>0) {
      band(0,u.shelf-la,u.shelf,v.shelf-lb,v.shelf,shadow);
      band(0,u.shelf-la*.46,u.shelf,v.shelf-lb*.46,v.shelf,lit);
    }
  }
  // Banked powder at the foot, cool underside beneath the overhang.
  band(0,0,u.toe*strength,0,v.toe*strength,lip);
  band(0,capA-.06*strength,1,capB-.06*strength,1,shadow);
  band(0,capA,1,capB,1,lit);
}

// Use lighter and heavier snow loads in stands. All active props keep
// their physical identity. Each exit has its own snowline before the split
// is decided, including when both roads are still visible.
export function alpineArt(p:SprInst,s:Seg):string {
  const arm=p.br===1?s.forkLand?.right:s.forkLand?.left;
  const cover=arm?.snow??(s.theme===11?1:0);
  const name=p.name;
  if(arm&&arm.snow!==undefined) {
    if(cover<.36) {
      if(name==='snow_pine'||name==='snow_fir')return 'pine';
      if(name==='snow_dead_tree')return 'dead_tree';
      if(name==='snow_drift'||name==='snowman')return 'rock_a';
      if(name==='snow_rock')return 'rock_b';
      if(name==='snow_log')return 'log';
    } else {
      if(name==='cactus')return 'snow_rock';
      if(name==='desert_bush'||name==='tumbleweed')return 'snow_lip';
      if(name==='saguaro'||name==='cypress_tall')return 'snow_pine';
      if(name==='olive')return 'snow_fir';
      if(name==='vines'&&s.theme===6) {
        // The last wall ends at a rocky shoulder. One timber stack marks
        // the snowline before the low drifts merge into the spruce stand.
        if(cover<.49)return 'rock_b';
        if(cover<.62)return 'snow_rock';
        if(cover<.69&&Math.abs(p.x)<2.1)return 'snow_log';
        return cellRand(Math.floor(s.i/9),954)>.66?'snow_drift':'snow_lip';
      }
      if(name==='vines')return 'snow_log';
      if(name==='haybale'||name==='barrels')return 'snow_woodpile';
    }
  }
  if(name==='snow_pole')return 'snow_marker';
  const seed=p.x>0?942:941;
  if(name==='snow_drift')return cellRand(s.i,seed)>.23?'snow_lip':name;
  if(name==='snow_pine'||name==='snow_fir') {
    const load=.65*cellRand(Math.floor(s.i/92),seed)+.35*cellRand(s.i,seed+2);
    if(load<.61*cover)return name==='snow_pine'?'snow_spruce':'snow_larch';
  }
  return name;
}
