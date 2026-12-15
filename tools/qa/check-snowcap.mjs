// Run from the repository root with node tools/qa/check-snowcap.mjs.
import assert from 'node:assert/strict';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const m=await rendererModule('output/snowcap-art'), banks=loadBanks(m);
for (const [mode,bank] of Object.entries(banks)) {
  const scale=mode==='plus'?2:1;
  for(const [art,source] of [['snow_larch','snow_fir'],['snow_spruce','snow_pine'],
    ['snow_marker','snow_pole'],['snow_lip','snow_drift']]) {
    const {w,h}=bank.get(art),old=bank.get(source);
    assert.deepEqual([w,h],[old.w,old.h],mode+' '+art+' footprint');
  }
  for(const art of ['cabin_alpine_lit','cabin_lodge_lit']) {
    const {data,w}=bank.get(art);
    assert.equal(w,104*scale);
    assert.ok(data.some(c=>c>>>24===254),art+' lit windows');
    assert.ok(data.some(c=>c>>>24===255),art+' unlit walls');
  }
  assert.ok(bank.get('snow_woodpile'));
  assert.equal(bank.get('far_s12').w,640*scale);
}

const renderer=new m.Renderer(m.createRenderContext('classic'),banks.classic);
for(const path of [[0,5,6,11,12],[0,5,8,11,13]]) {
  const track=new m.Track(path);
  const cabins=new Set();
  for(const s of track.segs) {
    if(s.theme!==11)continue;
    for(const g of [s.landscape.left,s.landscape.right]){
      assert.ok(g.snow.toe<g.snow.cap && g.snow.cap<=1);
      g.points.forEach(({x,h},i)=>{
        assert.ok(Number.isFinite(h)&&Number.isFinite(x));
        if(i)assert.ok(x>g.points[i-1].x,'ordered bank at '+s.i);
      });
    }
    for(const p of s.sprites) {
      if(!p.name.startsWith('cabin_')||p.hit)continue;
      const g=p.x>0?s.landscape.right:s.landscape.left;
      assert.ok(!s.gate&&s.fork<0&&g.plot?.houseSegment===s.i);
      assert.ok(Math.abs(g.plot.worldY-s.y1-p.y)<.01,'grounded cabin');
      cabins.add(p.name);
    }
  }
  assert.equal(cabins.size,3,'both new chalets and the original cabin');
  for(const col of [2,3]) {
    const f=track.forks[col], left=path[col+1]===f.left;
    let ground=col===2?0:1, sky=ground;
    for(let i=f.start;i<f.end+231;i++) {
      const seg=track.segs[i];
      if(i<f.end){
        const arm=left?seg.forkLand.left:seg.forkLand.right;
        const change=(arm.snow-ground)*(col===2?1:-1);
        assert.ok(change>=0&&change<.01,'continuous snowline at '+i);
        if(col===2)assert.equal((left?seg.forkLand.right:seg.forkLand.left).snow,undefined);
        ground=arm.snow;
      }
      const node=seg.theme;
      const st=renderer.scenicBlend({track,playerSeg:seg,playerZ:i*m.SEG_LEN,fork:f,
        forkSide:i<f.nose?0:left?-1:1,stageBlend:{from:node,to:node,t:0}});
      const weight=(st.from===11?1-st.t:0)+(st.to===11?st.t:0);
      assert.ok(Math.abs(weight-sky)<.01,'continuous skyline at '+i);
      sky=weight;
    }
    assert.equal(ground,col===2?1:0);
    assert.equal(sky,ground);
  }
}
console.log('PASS Snowcap Pass in Classic and Plus, both entries and exits');
