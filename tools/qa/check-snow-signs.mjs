// From the repository root: node tools/qa/check-snow-signs.mjs [output]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {rendererModule,loadBanks,saveFrame} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/snow-signs');
const m=await rendererModule(out),banks=loadBanks(m),rows=[];
const focus=[
  [38,'sign_right',-1], // last chevron, 268 segments past the split gate
  [1249,'sign_right',-1],[1269,'ice_sign',-1],
  [1289,'sign_right',-1],[1289,'ice_sign',1],
  [1329,'sign_right',-1],[1344,'ice_sign',1],
];

// Draw identical weather twice, suppressing just the target on the second
// pass. Keep all trees, snow markers, terrain and neighbouring signs in view.
function shot(race,mode,hide){
  const ctx=m.createRenderContext(mode),view=new m.Renderer(ctx,banks[mode]);
  const rand=Math.random,seed=race.seed;
  try{
    let state=111;
    Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    view.time=4;
    if(hide){
      const sprite=view.sprite.bind(view);
      view.sprite=(p,...args)=>{if(p!==hide)sprite(p,...args);};
    }
    view.render(race);
    return ctx.fb;
  }finally{Math.random=rand;race.seed=seed;}
}
function pixels(a,b){
  let count=0;
  for(let i=0;i<a.data.length;i++)if(a.data[i]!==b.data[i])count++;
  return count/(a.w/320)**2;
}

for(const path of [[0,5,8,11,13],[0,5,6,11,13],[0,1,6,11,13]]){
  const t=new m.Track(path),race=new m.Race(t),start=t.stages[3].startSeg;
  const alternate=new m.Track([...path.slice(0,3),path[2]===8?9:7]);
  alternate.choose(3,11);
  assert.equal(alternate.stages[3].startSeg,start);
  const signs=[];
  for(let i=start;i<t.stages[3].endSeg;i++){
    // A prepared route only adds the next gate crowd on joining that gate.
    // Compare the entire intervening verge and only the warnings at the fork.
    const solids=s=>s.sprites.filter(p=>p.hit>0&&(s.fork<0||p.name.endsWith('_sign')||p.name.startsWith('sign_')));
    assert.deepEqual(solids(t.segs[i]),solids(alternate.segs[i]),'different verge after late choice at '+i);
    for(const p of solids(t.segs[i]))if(p.name==='ice_sign'||p.name.startsWith('sign_')){
      signs.push([i-start,p.name,Math.sign(p.x)]);
    }
  }
  assert.equal(signs.length,73);
  for(const [z,name,side] of focus)assert.ok(signs.some(([i,n,x])=>z===i&&name===n&&side===x));
  for(const [z,name,side] of signs){
    const s=t.segs[start+z],p=s.sprites.find(v=>v.name===name&&side*v.x>0);
    assert.ok(p?.hit>0,name+' missing at '+z);
    assert.ok(!s.sprites.some(q=>q!==p&&q.name.includes('sign')&&q.x*side>0));
    for(const mode of ['classic','plus'])for(const lane of [-.75,.75]){
      for(const d of [38,1269,1289].includes(z)?[23,32,44]:[23,32]){
        race.warp(3,z-d-m.PLAYER_Z/m.SEG_LEN);
        race.state='race';race.speed=m.MAX_SPEED;race.playerX=lane;
        race.cars.length=0;race.carsBySeg.clear();
        if(race.fork?.col===2){
          race.forkSide=path[2]===8?1:-1;race.viewSide=race.forkSide;race.viewLock=1;
        }
        const full=shot(race,mode),visible=pixels(full,shot(race,mode,p));
        if(d===32&&[38,1269,1289].includes(z)){
          assert.equal(pixels(full,shot(race,mode)),0,'unstable control frame');
          saveFrame(full,resolve(out,[path.slice(1,3).join('-'),mode,lane,z].join('_')+'.png'));
        }
        rows.push({path,mode,lane,z,name,side,d,visible});
      }
    }
  }
}
writeFileSync(resolve(out,'visibility.json'),JSON.stringify(rows,null,2));
for(const q of rows){
  const minimum=q.d===44?10:q.d===23||focus.some(([z])=>z===q.z)?20:10;
  assert.ok(q.visible>=minimum,JSON.stringify(q));
}
console.log('PASS Snowcap, both entries, three prefixes, both lanes, Classic and Plus:',rows.length,'views');
