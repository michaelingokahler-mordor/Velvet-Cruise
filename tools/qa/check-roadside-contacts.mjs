// Recorded near misses. Keep the actual road curvature, branch and input
// sequence, then check the same obstacle head-on at two speeds.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {assertContact,checkBreakaways} from './roadside-assertions.mjs';
import {rendererModule,loadBanks,contactMask} from './plus-render-support.mjs';

const m=await rendererModule(resolve(process.argv[2]??'output/roadside-contacts'));
const anchor=m.PLAYER_Z/m.SEG_LEN,dt=1/60;
const banks=loadBanks(m),masks=['classic','plus'].map(mode=>contactMask(m,banks,mode));
function driver(t,col,z,x,speed=.62,branch=0) {
  const r=new m.Race(t);
  r.warp(col,z);
  r.state='race';
  r.cars.length=0;
  r.carsBySeg.clear();
  r.updateTraffic=()=>{};
  r.speed=m.MAX_SPEED*speed;
  r.playerX=x;
  if(branch) {
    r.forkSide=branch;
    r.viewSide=branch;
    r.viewLock=1;
    r.updateBlend();
  }
  return r;
}

// Check the road-facing edge of the obstacle throughout the contact window.
function checkEdge(t,col,z,p,s,branch) {
  const side=Math.sign(p.x);
  for(const d of [0,1,2]) {
    const r=driver(t,col,z-anchor-d,0,.62,branch);
    r.playerX=r.propX(p,s)+(p.hitOffset??0)-side*(p.hit+.145*.8-.001);
    for(const steer of [-.83,0,.83]) {
      r.steer=steer;
      for(const overlap of masks)overlap(r,{p,z});
    }
  }
}

// Path, node, object, local segment, approach length, steering, chosen exit.
const passes=[
  [[0,5,8,11,12],0,'palm_a',850,26,-.6],
  [[0,1,6,11,12],1,'rock_b',74,26,-.6],
  [[0,1,2,7,14],2,'lifeguard',7059,30,.6],
  [[0,1,2,7,13],2,'house',7386,34,-.6,-1],
  [[0,1,2,3,14],3,'rock_b',7134,42,-.6],
  [[0,1,2,3,4],4,'house_lit',2213,37,-.89],
  [[0,5,8,9,10],5,'sign_left',810,30,.6],
  [[0,5,8,9,10],5,'hwy_sign',3812,30,.6],
  [[0,5,6,11,12],6,'barrels',5195,30,-.6],
  [[0,1,6,7,13],7,'log',7503,34,-.6,-1],
  [[0,5,8,11,12],11,'ice_sign',4810,42,-.6],
  [[0,1,6,7,14],14,'rock_dark',1052,34,-.6],
];
for(const [path,node,name,z,offset,steer,branch=0] of passes) {
  const t=new m.Track(path),col=path.indexOf(node);
  const s=t.segs[t.stages[col].startSeg+z],side=Math.sign(steer);
  const p=s.sprites.find(v=>v.name===name&&v.hit>0&&Math.sign(v.x)===side&&(!branch||v.br===branch));
  const label=node+' / '+name+' +'+z;
  assert.ok(p,label+' missing');
  checkEdge(t,col,z,p,s,branch);
  const r=driver(t,col,z-offset,.75*side,.62,branch);
  for(let i=0;i<80&&r.playerSeg.i<=s.i&&!r.crashT;i++)r.update(dt,{steer,throttle:1,brake:0});
  assert.ok(!r.crashT&&!r.breakables.has(p)&&r.playerSeg.i>s.i,label+' should pass');
  for(const speed of [.62,.12]) {
    const hit=driver(t,col,z-anchor-1,0,speed,branch);
    hit.playerX=hit.propX(p,s)+(p.hitOffset??0);
    // At +4810 a fir shares the segment. Aim on the road side of the
    // signpost to miss the tree but keep the car on the sign.
    if(name==='ice_sign')hit.playerX+=.07;
    hit.collide(dt,speed);
    // The barrels slot at +5195 in Vineyard Valley is painted as rock.
    assertContact(m,hit,p,true,speed,label,node===6?'rock_b':name);
  }
}

// The car used to gain a little distance on every frame of held throttle,
// even though the speedometer read zero. Test the actual driving loop.
const coast=new m.Track(m.COAST_PATH.slice());
checkBreakaways(m,coast);
const gas={steer:0,throttle:1,brake:0};
for(const [col,z,name] of [
  [0,2944,'palm_a'],[0,1455,'sign_right'],[1,6131,'rock_b'],
  [2,4886,'beach_rail'],[2,4455,'umbrella_a'],[2,3927,'umbrella_b'],
]) {
  const s=coast.segs[coast.stages[col].startSeg+z];
  const p=s.sprites.find(v=>v.name===name&&v.hit>0);
  assert.ok(p,name+' must have a footprint');
  checkEdge(coast,col,z,p,s,0);
  const x=p.x+(p.hitOffset??0);
  for(const step of [1/20,1/60]) {
    if(col===2 || name==='sign_right') {
      for(const speed of [.12,.7,1]) {
        const run=driver(coast,col,z-anchor-2.15,x,speed);
        run.update(step,gas);
        assertContact(m,run,p,true,speed,name);
        const after=run.speed;
        // The player can linger on a post or be pushed back across it.
        run.position=(s.i-1)*m.SEG_LEN-m.PLAYER_Z;
        for(let i=0;i<5;i++)run.collide(step,speed);
        assert.equal(run.speed,after,name+' repeated drag');
        assert.equal(run.breakables.hits,1,name+' must not charge twice');
      }
      continue;
    }
    const r=driver(coast,col,z-anchor-2.15,x,.12);
    for(let i=0;i<15/step;i++)r.update(step,gas);
    assert.equal(r.crashT,0,name+' slow stop');
    assert.equal(r.speed,0,name+' held throttle');
    assert.equal(r.playerZ,(s.i-2)*m.SEG_LEN,name+' moved through obstacle');
    for(let i=0;i<2/step&&r.playerZ<=s.i*m.SEG_LEN;i++)r.update(step,{...gas,steer:-Math.sign(x)});
    assert.ok(r.playerZ>s.i*m.SEG_LEN&&r.speed>0&&!r.crashT,name+' steer clear');

    const fast=driver(coast,col,z-anchor-2.5,x,.7);
    fast.update(step,gas);
    assert.equal(fast.tumbleT,0,name+' high speed rollover');
  }
}

// At this palm the sand alone reduces speed below the rollover threshold
// between October's check and visible contact. Braking cancels that approach.
for(const step of [1/20,1/60])for(const brake of [0,1]) {
  const r=driver(coast,0,2944-anchor-5.01,-1.7865,.52);
  r.update(step,gas);
  assert.ok(!r.crashT&&r.speed>.42*m.MAX_SPEED,'no early hit');
  for(let i=0;i<10&&!r.crashT;i++)r.update(step,{steer:0,throttle:1-brake,brake});
  assert.ok(r.crashT>0&&r.speed<.42*m.MAX_SPEED,'contact after sand drag');
  assert.equal(r.tumbleT>=0,!brake,'braking must cancel the stored rollover speed');
}
const dodge=driver(coast,2,306-anchor-5.01,1.65,.52);
dodge.update(dt,gas);
for(let i=0;i<15;i++)dodge.update(dt,{...gas,steer:-1});
assert.ok(!dodge.crashT&&!dodge.breakables.hits&&dodge.playerSeg.i>coast.stages[2].startSeg+306,'steer past the sign after lining up');

// Olive tree in an old mill slot, press, cottage and forest exit cabin.
const valley=new m.Track([0,5,6,7,13]);
for(const z of [752,5780,5860,7347]) {
  const s=valley.segs[valley.stages[2].startSeg+z];
  const p=s.sprites.find(v=>v.hit&&v.name===(z===752?'windmill':'winery'));
  assert.ok(p,'Missing Vineyard Valley variant at +'+z);
  checkEdge(valley,2,z,p,s,p.br??0);
}

// A long frame crosses the sign AND changes the coordinate system. The
// middle is solid. Either exit must remain clear, even under the overhang.
for(const x of [0,-.30,.30,-.56,.56,-.78,.78]) {
  const t=new m.Track(m.COAST_PATH.slice()),f=t.forks[0],side=Math.sign(x);
  const signZ=f.nose-2-t.stages[0].startSeg;
  const r=driver(t,0,signZ-2.2-anchor,x,1);
  r.viewSide=side;
  r.viewLock=Math.abs(side);
  r.update(1/20,{steer:0,throttle:1,brake:0});
  assert.equal(r.crashT>0,Math.abs(x)<=.30,'fork at '+x);
  if(!r.crashT)assert.equal(r.forkSide,side);
}
console.log('Roadside contacts passed across ten stages, held stops, rollovers, braking and both fork exits.');
