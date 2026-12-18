// Run with npm run qa:lake. The masks below use actual game blits before
// occlusion. Glows, shadows and the player's dust are not solid objects.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const m=await rendererModule(resolve(process.argv[2]??'output/crystal-lake/contacts'));
const banks=loadBanks(m),dt=1/60,anchor=m.PLAYER_Z/m.SEG_LEN;
const carRadius=.145*.8;
const solid=s=>s.sprites.filter(p=>p.hit>0);
const limit=(s,side)=>side>0?1.14+s.beach-.1:3.2;
const label=o=>o.p.name+' at +'+o.z;

// Measure the opaque row of each base. Rounded stones have a narrow tip
// at ground level, so sample five logical rows higher.
function footprint(bank,p){
  const art=bank.get(p.name),density=art.density??1;
  const end=(art.h-(p.name==='lake_rock'?5:0)*density)*art.w;
  const row=art.data.subarray(end-art.w,end);
  const half=Math.min(art.w/2-row.findIndex(v=>v>>>24),row.findLastIndex(v=>v>>>24)+1-art.w/2);
  assert.ok(half>0&&row.some(v=>v>>>24));
  return half/density*p.scale*m.SPR_S/m.ROAD_W;
}

function contactMask(mode){
  const ctx=m.createRenderContext(mode),fb=ctx.fb,view=new m.Renderer(ctx,banks[mode]);
  const prop=new m.FB(fb.w,fb.h),body=new m.FB(fb.w,fb.h);
  const sprite=view.sprite.bind(view),blit=fb.blit.bind(fb);
  let target,mask;
  fb.blit=(...args)=>{blit(...args);mask?.blit(...args);};
  view.sprite=(p,...args)=>{mask=p===target?prop:null;sprite(p,...args);mask=null;};
  return (r,o)=>{
    target=o.p;prop.clear(0);body.clear(0);
    const draw=r.drawPlayer;
    r.drawPlayer=(...args)=>{mask=body;draw.call(r,...args);mask=null;};
    try {view.render(r);} finally {r.drawPlayer=draw;}
    let pixels=0;
    for(let i=0;i<fb.data.length;i++)if(body.data[i]>>>24&&prop.data[i]>>>24)pixels++;
    assert.ok(pixels>0,mode+' no visible contact with '+label(o));
    return pixels;
  };
}

function drive(track,z,x,speed){
  const r=new m.Race(track);
  r.warp(4,z);r.state='race';r.cars.length=0;r.carsBySeg.clear();
  r.playerX=x;r.speed=speed*m.MAX_SPEED;
  return r;
}

// Reproduce the three reported steering manoeuvres. Re-test the rock with
// its old coordinates and original scale but the calibrated base.
function excursion(track,from,to,side){
  const r=drive(track,from,.75*side,.62),end=track.stages[4].startSeg+to;
  for(let k=0;k<60&&r.playerSeg.i<=end;k++){
    r.update(dt,{steer:.6*side,throttle:1,brake:0});
    assert.equal(r.crashT,0,'unexpected collision before +'+to);
  }
  assert.ok(r.playerSeg.i>end);
}

function boundaries(track,o){
  const {p,s,z,side}=o,x=p.x-side*(p.hit+carRadius);
  for(const dx of [-.01,.01]){
    const r=drive(track,z-anchor-1,x+side*dx,.62);
    r.collide(dt,.62);
    assert.equal(r.crashT>0,dx>0,'lateral limit '+label(o));
  }
  for(const d of [2.01,2,1.99]){
    const r=drive(track,z-anchor-d,x+side*.01,.62);
    r.collide(dt,.62);
    assert.equal(r.crashT>0,d<=2,'front limit '+label(o));
  }
  const swept=drive(track,z-anchor-2.5,x+side*.1,.99);
  swept.update(.05,{steer:0,throttle:1,brake:0});
  assert.ok(swept.playerZ>s.i*m.SEG_LEN&&swept.crashT>0,'skipped '+label(o));
  const clear=drive(track,z-anchor+1,x+side*.01,.99);
  clear.collide(.05,.99,x-side*.1,s.i-3);
  assert.equal(clear.crashT,0,'late contact '+label(o));
}

// Keep a second car on the same line with the target disabled. Check
// overlap in that frame, before a crash animation or nudge moves the car.
function approach(track,o,speed,overlap){
  const {s,p,side}=o,z=o.z-anchor-3.4,x=p.x-side*(p.hit+.04);
  const r=drive(track,z,x,speed),control=drive(track,z,x,speed);
  const input={steer:0,throttle:1,brake:0};
  for(let k=0;k<16;k++){
    r.update(dt,input);
    const hit=p.hit;p.hit=0;
    try {control.update(dt,input);} finally {p.hit=hit;}
    assert.ok(!control.crashT&&control.speed>0,'blocked control '+label(o));
    if(!r.crashT&&r.speed>0)continue;
    const distance=s.i-r.playerZ/m.SEG_LEN;
    assert.ok(distance>=0&&distance<=2,label(o));
    assert.ok(speed>.18?r.crashT>0:!r.crashT&&!r.speed,label(o));
    return overlap(control,o);
  }
  assert.fail('no reaction to '+label(o));
}

for(const path of [[0,5,8,11,13],[0,1,6,7,13]]){
  const track=new m.Track(path),stage=track.stages[4],start=stage.startSeg;
  const goal=track.goalSeg-start,road=track.segs.slice(start);
  const objects=road.flatMap((s,z)=>solid(s).map(p=>({p,s,z,side:Math.sign(p.x)})));
  const route=path.join('/');
  assert.ok(road.every(s=>s.theme===13&&!s.rail&&(s.soft||!s.wallH)),'hidden forest or rail');
  const shoreline=road.flatMap((s,z)=>s.sprites.filter(p=>/^rowboat$|^cabin.*_lit$/.test(p.name))
    .map(p=>({p,s,z,side:Math.sign(p.x)})));
  assert.ok(shoreline.some(o=>o.p.name==='rowboat')&&shoreline.some(o=>o.p.name==='cabin_lit'));
  // A last-minute switch must not reintroduce the old scenery.
  const live=new m.Track([...path.slice(0,4),path[3]===11?12:14]);
  live.choose(4,13);
  assert.equal(live.stages[4].startSeg,start);
  for(const s of road)assert.deepEqual(solid(live.segs[s.i]),solid(s),route+' changed +'+(s.i-start));
  for(const [from,to,side] of [[211,245,-1],[215,255,-1],[731,771,1]])excursion(track,from,to,side);
  const rock=objects.find(o=>o.p.name==='lake_rock').p,cell=road[255],props=cell.sprites;
  cell.sprites=[...props,{...rock,x:-2.2809397083497527,scale:1.8,hit:rock.hit*1.8/rock.scale,y:0}];
  try {excursion(track,215,255,-1);} finally {cell.sprites=props;}
  const samples=new Map();
  for(const o of objects){
    const {p,s,z,side}=o;
    assert.ok(p.y<=50&&Math.abs(p.x)-p.hit>=1.4,label(o));
    assert.ok(Math.abs(p.x)-p.hit-carRadius<limit(s,side), 'unreachable '+label(o));
    if(z<goal)samples.set(p.name+side,o);
  }
  for(const name of ['lake_spruce','birch','lake_rock','crowd','sign_left','sign_right']){
    assert.ok([...samples.values()].some(o=>o.p.name===name),'missing contact '+name);
  }
  for(const o of samples.values())boundaries(track,o);
  for(const mode of ['classic','plus']){
    const overlap=contactMask(mode);
    // At full steering lock even the roof and the outermost oar must
    // stay beyond the run-off, allowing for the full car body.
    for(const o of shoreline){
      const {p,s,side}=o,art=banks[mode].get(p.name);
      const half=art.w/(art.density??1)*p.scale*m.SPR_S/(2*m.ROAD_W);
      assert.ok(!p.hit&&Math.abs(p.x)-half>limit(s,side)+.145,'intrudes on run-off '+label(o));
    }
    for(const o of objects){
      const {p,s,z,side}=o;
      assert.ok(Math.abs(footprint(banks[mode],p)-p.hit)<1e-7,'wrong footprint '+label(o));
      for(const dir of [-side,side]){
        const x=p.x+dir*(p.hit+carRadius-.001);
        if(Math.abs(x)>limit(s,side))continue;
        const r=drive(track,z-anchor-1.99,x,.62);
        r.steer=dir;
        overlap(r,o);
      }
    }
    const hits=[...samples.values()].flatMap(o=>[.12,.62].map(speed=>approach(track,o,speed,overlap)));
    console.log(route,mode,shoreline.length,'boat and cabin clearances,',objects.length,'visible footprints,',hits.length,
      'approaches, minimum shared pixels',Math.min(...hits));
  }
  for(const x of [-.75,.75]){
    const r=drive(track,goal-30,x,.8);
    for(let i=0;i<360;i++){
      r.update(dt,{steer:0,throttle:1,brake:0});
      assert.equal(r.crashT,0,'crash on victory roll-out '+route);
    }
    assert.ok(r.state==='goal'&&r.playerSeg.i>track.goalSeg+100);
  }
}
