// Hand-laid boards, paddocks and grass streaks. All edges follow the same
// projected knots as the ground, including when a hill hides the next lot.
import { mix, rgb, type Col, type FB } from '../core/fb';
import type { CovePoint } from './cove';
import type { LandSection } from './landscape';
import { cellRand } from './terrain';
import { ROAD_W } from './config';
import { halfGauge, railHeight } from './gold-rush';

type Band=(k:number,a:number,b:number,c:number,d:number,tone:Col)=>void;
const earth=[0xc78e60,0xb47c50,0xc99459,0xaa6843,0x985253,0x724351].map(rgb);
const grass=[0xd19853,0xb88642,0x969040,0x937033,0x9f6550,0x754657].map(rgb);
const [dust,shade,slate,lit,sand]=
  [0xe3aa6c,0x543341,0x66505a,0xffb761,0xefbc7c].map(rgb);
const [beam,wood,woodlit,ballast]=[0x583038,0xad6a43,0xf1ad67,0x82584c].map(rgb);

export function goldFace(a:LandSection,b:LandSection,k:number,span:number,band:Band) {
  const v=a.gold!,u=b.gold!;
  const base=mix(earth[k],grass[k],v.grass);
  const surface=(c:Col)=>band(k,0,1,0,1,c);
  const stripe=(l:number,r:number,c:Col)=>band(k,l,r,l,r,c);
  if(k===1&&v.boards>0){
    // Joints run across the path. Long edging strips hold a stable shape
    // even once individual boards are smaller than a screen pixel.
    const level=v.boards,plank=mix(wood,woodlit,.11+v.step*.39);
    surface(mix(base,plank,level));
    stripe(0,.098,mix(base,beam,level));
    stripe(.095,.146,mix(base,woodlit,level));
    stripe(.925,1,mix(base,beam,level*.8));
    if(span>11){
      if(v.z%3===0)stripe(.146,.925,mix(plank,beam,level*.48));
      stripe(.56,.59,mix(base,beam,level*.53));
      if(v.step>.53)stripe(.22,.41,mix(plank,woodlit,level*.28));
      if(v.z%7===0)stripe(.088,.121,mix(wood,beam,level));
    }
    return;
  }
  const tone=k<3?mix(base,v.boards>0?ballast:dust,v.path*.69):base;
  surface(tone);
  if(k===2&&v.rail&&u.rail){
    // Keep the boardwalk on band 1. The tracks have their own formation
    // on the flat part of the valley, independent of the width of band 2.
    const strip=(x:number,y:number,l:number,r:number,c:Col)=>{
      const t=(g:LandSection,p:number)=>(p*ROAD_W-g.points[2].x)/(g.points[3].x-g.points[2].x);
      band(2,t(a,x+l),t(a,x+r),t(b,y+l),t(b,y+r),c);
    };
    const bed=(x:number,y:number)=>{
      const fade=Math.min(1,(v.z-4470)/33);
      strip(x,y,-.8,.8,mix(tone,ballast,fade));
      strip(x,y,-.72,.72,mix(tone,v.step<.45?slate:trackRock,fade));
      if(v.z%3===0)strip(x,y,-.67,.67,mix(tone,beam,fade));
    };
    const line=(x:number,y:number)=>{
      for(const d of [-halfGauge,halfGauge]){
        strip(x,y,d-.065,d+.06,iron);
        strip(x,y,d-.046,d+.021,steel);
      }
    };
    const spur=v.rail.siding,far=u.rail.siding;
    if(v.z>=4896&&v.z<4979){
      // Separate boarding platform on the depot side of the main line.
      strip(0,0,5.08,8.05,v.z%4===0?beam:wood);
      strip(0,0,5.08,5.21,beam);
      strip(0,0,5.21,5.3,woodlit);
    }
    if(spur!==undefined&&far!==undefined)bed(spur,far);
    bed(v.rail.main,u.rail.main);
    if(spur!==undefined&&far!==undefined)line(spur,far);
    line(v.rail.main,u.rail.main);
    return;
  }
  if(k===2&&span>=5){
    // Broken meadows and the dry bed of the wash. Neither rises above
    // the cattle. Its edges follow the same world knots from frame to frame.
    const a0=.13+.33*v.ledge,a1=.13+.33*u.ledge;
    const field=mix(tone,v.grass>.32?sand:shade,.12*(1-v.path));
    band(k,a0,a0+.34,a1,a1+.34,field);
    band(k,a0+.27,a0+.31,a1+.27,a1+.31,mix(field,lit,.14));
  }
  if(k>3||span<4||v.path>.55)return;
  // Tapered seams of sunlit grass and exposed gravel.
  const length=k===0?8:k===1?11:21;
  const z=v.z+37*k,cell=Math.floor(z/length),j=z%length;
  const seed=cellRand(cell,3918+k);
  const mid=.28+.44*cellRand(cell,3929+k);
  const h=(.08+.15*seed)*(1-v.path);
  const taper=(x:number)=>h*Math.max(0,Math.min(1,x/3,(length-1-x)/4));
  const l=taper(j),r=taper(j+1);
  if(l+r===0||seed<.18)return;
  band(k,mid-l,mid+l,mid-r,mid+r,mix(tone,seed>.54?lit:shade,.13+.19*v.grass));
  if(v.grass>.3&&span>12&&k>0)
    band(k,mid-l,mid-l*.56,mid-r,mid-r*.56,mix(tone,sand,v.grass*.66));
}

type Project=(p:CovePoint,far:boolean)=>[number,number];

const [trackRock,iron,steel,railLight,sleeper]=[0x705459,0x362638,0xa3897b,0xe6bf94,0x713b2d].map(rgb);

// Seen broadside, a steel rail can be wider than a dozen pixels but less
// than one scanline deep. Give its web and running surface a visible edge.
export function railEdges(fb:FB,a:LandSection,b:LandSection,point:Project,tint:(c:Col)=>Col,near:number,far:number) {
  const u=a.gold!.rail,v=b.gold!.rail;
  if(!u||!v)return;
  const h=railHeight(near),k=railHeight(far);
  const edge=(x:number,y:number)=>{
    const [xa,ya]=point({x:(x-.71)*ROAD_W,h:a.points[2].h},false);
    const [xb,yb]=point({x:(y-.71)*ROAD_W,h:b.points[2].h},true);
    // At a grazing angle the sleeper tops vanish. Keep the exposed
    // timber ends and the thin, shaded fascia of the gravel embankment.
    if(Math.max(xa,xb)>=0&&Math.min(xa,xb)<fb.w){
      fb.poly([xa,ya,xb,yb,xb,yb+k*.92,xa,ya+h*.92],tint(ballast));
      if(a.gold!.z%3===0){
        fb.poly([xa,ya-h*.4,xb,yb-k*.4,xb,yb+k,xa,ya+h],tint(sleeper));
        fb.poly([xa,ya-h*.4,xb,yb-k*.4,xb,yb+.25,xa,ya+.25],tint(wood));
      }
    }
    for(const d of [halfGauge,-halfGauge]){
      const [ax,ay]=point({x:(x+d)*ROAD_W,h:a.points[2].h},false);
      const [bx,by]=point({x:(y+d)*ROAD_W,h:b.points[2].h},true);
      if(Math.max(ax,bx)<0||Math.min(ax,bx)>fb.w)continue;
      fb.poly([ax,ay+.45,bx,by+.45,bx,by-k,ax,ay-h],tint(iron));
      if(h>=1.2)fb.poly([ax,ay-h+1,bx,by-k+1,bx,by-k,ax,ay-h],tint(d>0?steel:railLight));
    }
  };
  if(u.siding!==undefined&&v.siding!==undefined)edge(u.siding,v.siding);
  edge(u.main,v.main);
}

const siding=[0x752d35,0x844736,0x254047,0x574058].map(rgb);
const [ink,glass,glow,night]=[0x291e31,0xec8b45,0xffd77d,0x44435a].map(rgb);
const flags=[0xe13634,0xffecb7,0x34758d,0xf89633,0xab2338].map(rgb);

/** Vertical faces use the same near and far knots as the boards beneath them. */
export function goldVerge(fb:FB,a:LandSection,b:LandSection,point:Project,tint:(c:Col)=>Col) {
  const u=a.gold!,v=b.gold!;
  if(!u.fence&&!v.fence&&!u.wall&&u.pennants===undefined)return;
  const x=u.wall?.x??u.fence?.x??3.56*ROAD_W,farX=v.fence?.x??x;
  const [xa,ya]=point({x,h:a.points[2].h},false),[xb,yb]=point({x:farX,h:b.points[2].h},true);
  if(Math.max(xa,xb)<0||Math.min(xa,xb)>=fb.w)return;
  const sy=ya-point({x,h:a.points[2].h+1},false)[1],ty=yb-point({x:farX,h:b.points[2].h+1},true)[1];
  const face=(lo:number,hi:number,c:Col,farLo=lo,farHi=hi)=>{
    fb.poly([xa,ya-lo*sy,xb,yb-farLo*ty,xb,yb-farHi*ty,xa,ya-hi*sy],tint(c));
  };
  const post=(height:number,width:number)=>{
    const top=ya-height*sy,w=Math.max(1,width*sy);
    fb.rect(xa-w/2,top,w,ya-top,tint(beam));
    fb.rect(xa-w/2,top,w*.55,ya-top,tint(wood));
    fb.rect(xa-w/2,top,w,Math.min(2,w),tint(woodlit));
  };
  if(u.wall){
    const {panel,length,height:h,tone}=u.wall;
    const bay=9+tone,j=panel%bay;
    face(0,h,ink);
    if(panel===length-1||j===0)return;
    const clap=mix(siding[tone],shade,u.step*.31);
    face(140,h-215,clap);
    if(h*sy>20){
      for(let board=405;board<h-335;board+=385){
        face(board,board+72,mix(clap,ink,.5));
        face(board+72,board+113,mix(clap,wood,.33));
      }
      if(h>4200)face(2150,2290,beam);
      if(j===1)face(125,h-220,mix(clap,ink,.52));
    }
    face(h-188,h-120,wood);
    face(240,320,beam);
    if(j>=3&&j<=7&&panel-j+7<length-1){
      for(const level of h>4200?[540,2740]:[480]){
        const dark=cellRand(panel-j+length,level+tone)<.27;
        face(level,level+1190,ink);
        face(level,level+83,wood);
        face(level+1140,level+1230,wood);
        if(j===3||j===7)face(level+84,level+1130,beam);
        if(j>3&&j<7){
          face(level+122,level+665,j===5?beam:dark?night:glass);
          face(level+718,level+1080,j===5?beam:dark?slate:glow);
        }
      }
    }
    return;
  }
  if(u.pennants!==undefined){
    const n=u.pennants,t=n%40;
    if(!t)post(3310,138);
    if(v.pennants===undefined)return;
    const cord=(i:number)=>3110-680*i*(40-i)/400;
    const h=cord(t),far=cord(t+1);
    const drop=(i:number)=>Math.max(0,760-240*Math.abs(i-4));
    face(h-drop(t%8),h,flags[(Math.floor(n/8)+Math.floor(n/40))%flags.length],far-drop(t%8+1),far);
    face(h,h+81,ink,far,far+81);
    return;
  }
  if(!u.fence)return;
  const n=u.fence.bay,i=n%11;
  if(v.fence){
    // The top rail starts high on the corner post and settles over one bay.
    const high=526+Math.max(0,11-n)*35,farHigh=Math.max(526,high-35);
    // Subpixel boards used to miss entire scanlines. Keep a single continuous
    // silhouette in the distance, then resolve the pair and finally the grain.
    const rail=(h:number,k:number)=>{
      if(135*ty<2.5){
        const y=ya-(h+67.5)*sy,end=yb-(k+67.5)*ty;
        const a=Math.max(.5,67.5*sy),b=Math.max(.5,67.5*ty);
        fb.poly([xa,y+a,xb,end+b,xb,end-b,xa,y-a],tint(mix(beam,wood,.28)));
      }else{
        face(h,h+135,beam,k,k+135);
        face(h+45,h+129,wood,k+45,k+129);
        face(h+106,h+135,woodlit,k+106,k+135);
      }
    };
    if((high-192)*sy<1.65){
      rail((192+high)/2,(192+farHigh)/2);
    }else{
      rail(192,192);
      rail(high,farHigh);
    }
    if(92*ty>=1&&Math.floor(n/11)%3===0){
      const cross=(j:number)=>201+(n%66<33?j:11-j)*31;
      face(cross(i),cross(i)+92,beam,cross(i+1),cross(i+1)+92);
      if(92*ty>=2)face(cross(i)+44,cross(i)+92,wood,cross(i+1)+44,cross(i+1)+92);
    }
  }
  if(!i&&!u.fence.gate)post((n===0||!v.fence?1050:845)+u.step*66,n===0||!v.fence?182:135);
}
