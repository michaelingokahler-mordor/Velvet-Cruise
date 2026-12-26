// Run from the repository root. Read both sprite atlases, and exercise the
// same swept collision and rendering code as the running game.
import assert from 'node:assert/strict';
import {assertContact} from './roadside-assertions.mjs';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const m=await rendererModule(resolve(process.argv[2]??'output/painted-desert/contacts'));
const banks=loadBanks(m),track=new m.Track(m.GOAL_A_PATH);
const stage=track.stages[2],start=stage.startSeg,fork=track.forks[2];
const road=track.segs.slice(start,fork.end),dt=1/60,anchor=m.PLAYER_Z/m.SEG_LEN;
const objects=road.flatMap(s=>s.sprites.filter(p=>p.hit>0&&p.name!=='fork_sign')
  .map(p=>({p,s,side:Math.sign(p.x)})));
const label=({s,p})=>p.name+' at +'+(s.i-start);

// The boulder comes to a single-pixel tip. Measure just above the point
// where the two sides start to round off, in logical atlas coordinates.
function footprint(bank,p){
  const art=bank.get(p.name),density=art.density??1;
  const end=(art.h-(p.name==='red_rock'?5:0)*density)*art.w;
  const row=art.data.subarray(end-art.w,end);
  const half=Math.min(art.w/2-row.findIndex(v=>v>>>24),row.findLastIndex(v=>v>>>24)+1-art.w/2);
  assert.ok(half>0&&row.some(v=>v>>>24));
  return half/density*p.scale*m.SPR_S/m.ROAD_W;
}

function drive(z,x,speed,branch=0){
  const r=new m.Race(track);
  r.warp(stage.index,z);
  r.state='race';r.cars.length=0;r.carsBySeg.clear();
  r.playerX=x;r.speed=speed*m.MAX_SPEED;
  if(branch){r.forkSide=branch;r.viewSide=branch;r.viewLock=1;}
  return r;
}

// Repeat the three reported steering manoeuvres on the current layout.
// Reinsert each original cactus and mesa, with its calibrated footprint,
// to verify that moving the object away is not the reason the test passes.
function excursion(from,to,side,x=.75*side){
  const r=drive(from,x,.62);
  for(let k=0;k<60&&r.playerSeg.i<=start+to;k++){
    r.update(dt,{steer:.6*side,throttle:1,brake:0});
    assert.equal(r.crashT,0,'unexpected collision before +'+to);
  }
  assert.ok(r.playerSeg.i>start+to);
}
assert.ok(!road.some(s=>s.sprites.some(p=>p.name==='gas_station')));
excursion(156,182,1);
// The relocated service station must leave the entire run-off open.
const stations=road.filter(s=>s.desertSite?.kind==='station');
assert.equal(stations.length,1);
const pump=stations[0].i-start;
for(const x of [1.5,2.4,3.2])excursion(pump-anchor-4,pump,0,x);
for(const [from,to,name,x,scale,flip] of [
  [331,365,'cactus',-1.7973543255822733,1.8,false],
  [645,682,'mesa_rock',2.734864462718833,3.4,true],
]){
  const side=Math.sign(x),s=road[to],props=s.sprites;
  const sample=objects.find(o=>o.p.name===name&&o.side===side);
  assert.ok(sample,name);
  excursion(from,to,side);
  const hit=sample.p.hit*scale/sample.p.scale;
  s.sprites=[...props,{name,x,scale,flip,hit,y:0}];
  try {excursion(from,to,side);} finally {s.sprites=props;}
}

// A fork's centre sign protects the nose before the driver commits.
// The two groups beside the gates instead belong to individual branches.
const nose=track.segs[fork.nose-2];
assert.ok(nose.sprites.some(p=>p.name==='fork_sign'&&p.hit>0&&!p.x));
for(const [x,dz,hit] of [[0,-2.01,false],[0,-2,true],[0,0,true],[0,.5,false],[-.38,-1,true],[.38,-1,true],[-.48,-1,false],[.48,-1,false]]){
  const r=drive(nose.i-start-anchor+dz,x,.62);
  r.collide(dt,.62);
  assert.equal(r.crashT>0,hit,'fork nose at '+x+', dz '+dz);
}

// A live route can insert its gate crowd after the scenery has been placed.
// Either exit must present the same hazards as the prebuilt route.
const solid=s=>s.sprites.filter(p=>p.hit>0);
for(const next of [fork.left,fork.right]){
  const live=new m.Track();
  live.choose(1,5);live.choose(2,8);
  if(next===fork.left)live.choose(3,next);else live.step();
  assert.equal(live.stages[3].node,next);
  for(const s of road)assert.deepEqual(solid(live.segs[s.i]),solid(s),'exit '+next+' at +'+(s.i-start));
}

const samples=[];
for(const side of [-1,1]){
  for(const name of ['saguaro','cactus','mesa_rock','red_rock','crowd',side===1?'sign_left':'sign_right']){
    const sample=objects.find(o=>o.s.fork<0&&o.p.name===name&&o.side===side);
    assert.ok(sample,'missing '+name+' on side '+side);
    samples.push(sample);
  }
  const crowd=objects.find(o=>o.s.fork>=0&&o.p.name==='crowd'&&o.p.br===side);
  assert.ok(crowd);
  samples.push(crowd);
  const barrels=objects.find(o=>o.p.name==='barrels'&&o.side===side);
  if(barrels)samples.push(barrels);
}

const carRadius=.145*.8;
const edge=({p,side})=>p.x-side*(p.hit+carRadius);
for(const o of samples){
  const {p,s,side}=o,x=edge(o),z=s.i-start-anchor;
  for(const delta of [-.01,.01]){
    const r=drive(z-1,x+side*delta,.62,p.br);
    r.collide(dt,.62);
    assertContact(m,r,p,delta>0,.62,'lateral limit '+label(o));
  }
  for(const distance of [2.01,2,1.99]){
    const r=drive(z-distance,x+side*.01,.62,p.br);
    r.collide(dt,.62);
    assertContact(m,r,p,distance<=2,.62,'front limit '+label(o));
  }
  // Even a long frame that crosses the entire object cannot skip the hit.
  const swept=drive(z-2.5,x+side*.1,.99,p.br);
  swept.update(.05,{steer:0,throttle:1,brake:0});
  assert.ok(swept.playerZ>s.i*m.SEG_LEN,'skipped '+label(o));
  assertContact(m,swept,p,true,.99,p.name+' sweep');
  const clear=drive(z+1,x+side*.01,.99,p.br);
  clear.collide(.05,.99,x-side*.1,s.i-3);
  assertContact(m,clear,p,false,.99,p.name+' late contact');
}

// Capture only the sprite blits before occlusion. Dust and shadows cannot
// count as contact. Reuse the frame buffers for the entire course.
function collisionPixels(mode){
  const ctx=m.createRenderContext(mode),fb=ctx.fb,view=new m.Renderer(ctx,banks[mode]);
  const prop=new m.FB(fb.w,fb.h),car=new m.FB(fb.w,fb.h);
  const sprite=view.sprite.bind(view),blit=fb.blit.bind(fb);
  let target,mask;
  fb.blit=(...args)=>{blit(...args);mask?.blit(...args);};
  view.sprite=(p,...args)=>{mask=p===target?prop:null;sprite(p,...args);mask=null;};
  return (r,o)=>{
    target=o.p;prop.clear(0);car.clear(0);
    const draw=r.drawPlayer;
    r.drawPlayer=(...args)=>{mask=car;draw.call(r,...args);mask=null;};
    try {view.render(r);} finally {r.drawPlayer=draw;}
    let n=0;
    for(let i=0;i<fb.data.length;i++)if(car.data[i]>>>24&&prop.data[i]>>>24)n++;
    assert.ok(n>0,mode+' no visible contact with '+label(o));
    return n;
  };
}

function approach(o,speed,overlap){
  const {s,p,side}=o,z=s.i-start-anchor-3.4,x=p.x-side*(p.hit+.04);
  const r=drive(z,x,speed,p.br),control=drive(z,x,speed,p.br);
  for(let k=0;k<16;k++){
    const input={steer:0,throttle:1,brake:0};
    r.update(dt,input);
    const hit=p.hit;p.hit=0;
    try {control.update(dt,input);} finally {p.hit=hit;}
    assert.ok(!control.crashT&&control.speed>0,'blocked control '+label(o));
    if (!r.crashT && r.speed>0 && !r.breakables.has(p)) continue;
    const distance=s.i-r.playerZ/m.SEG_LEN;
    assert.ok(distance>=0&&distance<=2,label(o));
    assertContact(m,r,p,true,speed,p.name+' approach');
    return overlap(control,o);
  }
  assert.fail('no reaction to '+label(o));
}

for(const mode of ['classic','plus']){
  const overlap=collisionPixels(mode);
  for(const o of objects){
    const {s,p,side}=o;
    assert.ok(p.y<=50&&Math.abs(p.x)-p.hit>=1.4&&Math.abs(edge(o))<3.2,label(o));
    assert.ok(Math.abs(footprint(banks[mode],p)-p.hit)<1e-7,'wrong footprint '+label(o));
    // Test either edge reachable on the run-off, with the steering pose
    // moving the car away from the contact point.
    for(const dir of [-side,side]){
      const x=p.x+dir*(p.hit+carRadius-.001);
      if(Math.abs(x)>3.2)continue;
      const r=drive(s.i-start-anchor-1.99,x,.62,p.br);
      r.steer=dir;
      overlap(r,o);
    }
  }
  const hits=samples.flatMap(o=>[.12,.62].map(speed=>approach(o,speed,overlap)));
  console.log(mode,objects.length,'visible footprints,',hits.length,
    'approaches including both fork arms, minimum shared pixels',Math.min(...hits));
}
