// Run from the repo root. An optional Git ref compares the driving data on
// every route with that revision, without checking it out.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildBaseline} from './helpers/baseline.mjs';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const out='output/coast-art';
const m=await rendererModule(out),banks=loadBanks(m);
const track=new m.Track(m.COAST_PATH);
const kinds=new Set();
let strips=0;
for(const s of track.segs) {
  const v=s.landscape?.verge;
  if(!v)continue;
  assert.ok([2,4].includes(s.theme)&&s.fork<0&&!s.gate&&!s.tunnel,'free verge at '+s.i);
  if(v.facade){
    const original=s.sprites.find(p=>p.x<0&&p.hit>0&&['house_lit','shack','house'].includes(p.name));
    assert.ok(original);
    kinds.add(v.facade);
    for(const bank of Object.values(banks)) {
      const current=bank.get(v.facade),source=bank.get(original.name);
      assert.equal(current.w,source.w,'facade width');
      assert.equal(current.h,source.h,'facade height');
    }
  }
  for(const band of v.bands??[]) {
    strips++;
    assert.ok(band.inner>=1.14&&band.farInner>=1.14,'paint clears the rumble strip');
    assert.ok(band.inner<=band.outer&&band.farInner<=band.farOuter);
  }
}
assert.ok(strips>0);
for(const name of ['shack_veranda','shack_lagoon','cove_villa_tower_lit','cove_villa_loggia_lit'])
  assert.ok(kinds.has(name),name);
for(const [mode,bank] of Object.entries(banks)){
  assert.ok(bank.get('beach_rail'));
  for(const name of ['cove_villa_tower_lit','cove_villa_loggia_lit']) {
    const {data}=bank.get(name);
    assert.ok(data.some(c=>c>>>24===254),'lit windows');
    assert.ok(data.some(c=>c>>>24===255),'unlit plaster');
  }
  const ctx=m.createRenderContext(mode),renderer=new m.Renderer(ctx,bank);
  const target=m.createRenderContext(mode),blank=m.rgb(0x193b25);
  for(const offset of [-180.5,0,123,378.5,639.9]){
    target.fb.clear(blank);
    renderer.bluffsBackdrop(target.logical,offset);
    const first=target.fb.data.slice();
    assert.ok(first.some(c=>c!==blank),'headlands in transition buffer');
    assert.ok(first.slice(m.HORIZON*target.profile.scale*target.fb.w).every(c=>c===blank),'sea stays open');
    target.fb.clear(blank);
    renderer.bluffsBackdrop(target.logical,offset+640);
    assert.deepEqual(target.fb.data,first,'seamless panorama');
  }
}
if(process.argv[2]) {
  const ref=process.argv[2];
  await buildBaseline(ref,"export { Track } from './src/game/track';",out+'/prior.cjs');
  const prior=createRequire(import.meta.url)('../../'+out+'/prior.cjs');
  const routes=[];
  function walk(path) {
    const next=m.NEXT[path.at(-1)];
    if(!next.length)routes.push(path);
    else for(const n of next)walk([...path,n]);
  }
  walk([0]);
  const driving=t=>({
    stages:t.stages,start:t.startTime,goal:t.goalSeg,forks:t.forks,
    road:t.segs.map(s=>[s.i,s.y1,s.y2,s.curve,s.theme,s.stage,s.fo,s.fork,s.wallH,s.wallOff,
      s.wallRH,s.wallROff,s.soft,s.rail,s.beach,s.gate,s.ice,s.iceL,s.iceR,s.tunnel]),
    obstacles:t.segs.flatMap(s=>s.sprites.filter(p=>p.hit>0&&p.y<=50).map(p=>[s.i,p])),
  });
  for(const path of routes)assert.deepEqual(driving(new m.Track(path)),driving(new prior.Track(path)),path.join('/'));
  console.log('PASS geometry, obstacles, forks and clocks on',routes.length,'routes against',ref);
}
console.log('PASS coastal art in Classic and Plus,',strips,'verge strips');
