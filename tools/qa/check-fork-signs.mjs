// Run from the repository root with npm run qa:signs.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';
import {forkRenderer,diff} from './fork-sign-support.mjs';

const out=resolve(process.argv[2]??'output/fork-signs');
const m=await rendererModule(out),banks=loadBanks(m),frame=await forkRenderer(m,banks,out);
const modes=['classic','plus'],lanes=[-.75,.75],anchor=m.PLAYER_Z/m.SEG_LEN;
let boards=0,switches=0,warnings=0;

function camera(t,f,i,x,br=0){
  const r=new m.Race(t);
  r.warp(f.col,i-anchor-t.stages[f.col].startSeg);
  r.state='race';r.speed=m.MAX_SPEED;r.playerX=x;
  r.cars.length=0;r.carsBySeg.clear();
  r.forkSide=br;r.viewSide=br||Math.sign(x);r.viewLock=1;
  if(i>=f.gate)r.stage=f.col+1;
  return r;
}
function changed(full,other){
  return diff(full.fb.data,other.fb.data)/full.scale**2;
}

function advance(t,f){
  const road=t.segs.slice(t.stages[f.col].startSeg,f.start);
  const signs=road.flatMap(s=>s.sprites.filter(p=>p.destinations).map(p=>({p,s})));
  assert.equal(signs.length,1);
  const [{p,s}]=signs;
  assert.deepEqual(p.destinations,[f.left,f.right]);
  assert.ok(!p.hit&&!s.tunnel&&!s.gate&&s.i<f.start-240);
  const board=banks.classic.get('fork_sign');
  assert.ok(-p.x-board.w*p.scale*m.SPR_S/m.ROAD_W/2>1.3,'overhang on the road');
  const distances=[0,1,2,3,6].includes(s.theme)?[38,45,51,57,63,69,75,81,87]:[45,51,57,63];
  for(const mode of modes)for(const lane of lanes)for(const d of distances){
    const r=camera(t,f,s.i-d,lane),full=frame(r,mode);
    assert.equal(full.panel,0,'panel overlaps the advance board');
    for(const node of p.destinations){
      const icon=m.THEMES[node].icon??'icon_coast';
      const pixels=changed(full,frame(r,mode,p,icon));
      assert.ok(pixels>=6,[mode,t.path.slice(0,f.col+1),lane,d,icon,pixels].join(' / '));
    }
  }
  boards++;
}

function arrows(t,f){
  return t.segs.slice(f.gate,f.end+100).flatMap(s=>s.sprites.filter(p=>p.name.startsWith('sign_'))
    .map(p=>[s.i,p.name,p.br,p.x,p.y,p.flip]));
}

function changeExit(prefix,dst){
  const col=prefix.length-1,other=m.NEXT[prefix[col]].find(n=>n!==dst);
  const t=new m.Track([...prefix,other]),ref=new m.Track([...prefix,dst]);
  const f=t.forks[col],br=f.left===dst?-1:1;
  // Both arms have to be ready before the decision, irrespective of the plan.
  const before=arrows(t,f).filter(([i])=>i<f.end);
  assert.deepEqual(before,arrows(ref,f).filter(([i])=>i<f.end));
  assert.ok(before.every(([,name,side,x,,flip])=>Math.abs(side)===1&&!flip&&
    (name==='sign_left'?x>0:x<0)),'centre-line or reversed warning');
  const r=camera(t,f,f.nose-.1,br);
  r.update(1/60,{steer:0,throttle:1,brake:0});
  assert.equal(r.forkSide,br);
  assert.equal(t.path[col+1],dst);
  assert.deepEqual(arrows(t,f),arrows(ref,f));
  assert.equal(t.segs[f.gate].gate.bonus,ref.segs[f.gate].gate.bonus);
  switches++;

  // Derive the expected signs independently from the actual destination bend.
  const bend=t.segs.slice(f.end,f.end+100).find(s=>Math.abs(s.curve)>2.8);
  const expected=bend?[100,60,20].map(back=>bend.i-back).filter(i=>i<f.end):[];
  assert.deepEqual(before.filter(a=>a[2]===br).map(a=>a[0]),expected);
  for(const i of expected){
    const p=t.segs[i].sprites.find(p=>p.br===br&&p.name.startsWith('sign_'));
    assert.equal(p.name,bend.curve<0?'sign_left':'sign_right');
    for(const mode of modes)for(const lane of lanes)for(const d of [23,32,44,58]){
      const r=camera(t,f,i-d,lane,br);
      const n=changed(frame(r,mode),frame(r,mode,p));
      assert.ok(n>=10,[mode,prefix,dst,i-f.gate,lane,d,n].join(' / '));
    }
    warnings++;
  }
}

function visit(prefix){
  const next=m.NEXT[prefix.at(-1)];
  if(!next.length)return;
  const t=new m.Track(prefix);
  advance(t,t.forks[prefix.length-1]);
  for(const dst of next){
    changeExit(prefix,dst);
    visit([...prefix,dst]);
  }
}
visit([0]);
assert.deepEqual([boards,switches,warnings],[15,30,19]);
console.log('PASS',boards,'approaches,',switches,'late choices,',warnings,'arm warnings in Classic and Plus');
