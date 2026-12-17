// Run from the repository root with npm run qa:valley.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {rendererModule,loadBanks} from './plus-render-support.mjs';
const m=await rendererModule(resolve(process.argv[2]??'output/death-valley/qa')),banks=loadBanks(m);
const at=(t,n)=>t.stages.find(s=>s.node===n).startSeg;
const land=(s,right)=>right?s.landscape.right:s.landscape.left;
const road=m.ROAD_W,px=m.SPR_S;
function check(t) {
  const start=at(t,9),f=t.forks[3],list=t.segs.slice(start,f.end);
  for(const g of t.forks.slice(2,4)){
    const signs=t.segs.slice(g.start-500,g.start).filter(s=>s.sprites.some(p=>p.destinations));
    assert.equal(signs.length,1);
    const s=signs[0],p=s.sprites.find(p=>p.destinations);
    assert.ok(g.start-s.i>=270,'Advance sign should be passed before the panel opens');
    assert.deepEqual(p.destinations,[g.left,g.right]);
    assert.ok(s.landscape.left.cutting<.05);
    assert.equal(p.hit,0);
  }
  const entry=t.forks[2];
  for(const d of [188,228]){
    const arrows=t.segs[entry.gate+d].sprites.filter(p=>p.name==='sign_right');
    assert.deepEqual(arrows.map(p=>p.br).sort(),[-1,1]);
    assert.ok(arrows.every(p=>p.x<0&&!p.flip),'each arrow faces the bend on its own arm');
  }
  const sites=list.filter(s=>s.valleySite);
  assert.deepEqual(sites.map(s=>s.valleySite.kind).sort(),['derrick','fin','garage','ledge','mill','mine','pump','spire','tow']);
  const tow=t.segs[start+2680].valleySite;
  assert.equal(tow.kind,'tow');assert.ok(tow.x>0);
  for (const [kind,br] of [['garage',-1],['mill',1]]) {
    const s=sites.find(s=>s.valleySite.kind===kind);
    assert.equal(s.valleySite.br,br);assert.ok(s.i>f.gate&&s.i<f.end);
  }
  const counts={},hash=createHash('sha256');
  for(const s of list) {
    hash.update(JSON.stringify([s.curve,s.y1,s.y2,s.sprites,s.valleySite,s.landscape]));
    for(const g of [s.landscape.left,s.landscape.right]){
      assert.ok(g.points.every((p,i)=>Number.isFinite(p.h)&&p.h>=0&&(!i||g.points[i-1].x<p.x)));
    }
    for(const p of s.sprites){
      counts[p.name]=(counts[p.name]??0)+1;
      if(p.hit>0&&['rock_dark','dead_tree','tele_pole','skull_post','wreck','sign_left','sign_right'].includes(p.name)){
        const spr=banks.classic.get(p.name);
        assert.ok(p.hit<=spr.w*p.scale*px/(2*road),'no oversized '+p.name);
        assert.ok(Math.abs(p.x)-p.hit>=1.39);
        assert.equal(p.y,0);
        assert.ok((Math.abs(p.x)+p.hit)*road<=land(s,p.x>0).points[0].x,
          p.name+' behind the slope at '+(s.i-start));
        if(s.fork<0)for(let k=1;k<=3;k++){
          const blocked=t.segs[s.i-k].sprites.some(q=>q.y===0&&Math.abs(q.x-p.x)<.25&&
            ['desert_bush','tumbleweed','dead_tree','rock_dark'].includes(q.name));
          assert.ok(!blocked,p.name+' masked at contact at '+(s.i-start));
        }
      }
    }
    if(s.valleySite) {
      const o=s.valleySite,g=land(s,o.x>0),x=Math.abs(o.x)*road;
      assert.ok(x-o.width/2>=g.points[0].x,'site clears runoff');
      assert.ok(o.y>=0&&o.width>0);
      if(['fin','spire','ledge'].includes(o.kind)){
        assert.ok(x-o.width/2>=g.points[2].x&&x+o.width/2<=g.points[3].x);
        assert.ok(Math.abs(g.points[2].h-g.points[3].h)<1e-6);
        assert.ok(o.y<=g.points[2].h);
      }
    }
  }
  assert.ok(counts.dead_tree>0&&counts.dead_tree<200);
  assert.ok(counts.tele_pole>0&&counts.tele_pole<70);
  assert.ok(counts.skull_post>0&&counts.skull_post<40);
  assert.ok(counts.wreck>0&&counts.wreck<=10);
  assert.equal(counts.pump_windmill??0,0);
  assert.ok(!t.segs[start+2359].sprites.some(p=>p.x<0&&p.y>0&&p.name==='rock_dark'));
  for(const [z,name,bound] of [[237,'rock_dark',.6],[802,'wreck',.75]]){
    const s=t.segs[start+z],p=s.sprites.find(p=>p.name===name&&p.x>0);
    assert.ok(p?.hit>0&&p.hit<bound/2);
    const r=new m.Race(t);r.warp(3,z-6);r.state='race';r.cars.length=0;
    r.position=s.i*m.SEG_LEN-m.PLAYER_Z;r.speed=m.MAX_SPEED*.62;
    const touch=p.x-p.hit-.145*.8;
    for(const delta of [-.01,.01]){
      r.playerX=touch+delta;r.collide(1/60,.62);assert.equal(r.crashT>0,delta>0,name+' contact');
    }
  }
  return {counts,digest:hash.digest('hex')};
}
const a=check(new m.Track([0,5,8,9,10])),b=check(new m.Track([0,5,8,9,12]));
assert.deepEqual(a,b,'the planned exit must not change the valley');
console.log('Death Valley: both routes, obstacle boundaries and landmarks OK',a);

// Compare the projected scene with and without each site at the same time.
// Both arms already exist at the fork, even before the next stage is built.
function landmarks(mode,track) {
  const ctx=m.createRenderContext(mode),fb=ctx.fb,view=new m.Renderer(ctx,banks[mode]);
  const race=new m.Race(track),start=at(track,9);
  let count=0;
  for(const s of track.segs.filter(s=>s.valleySite)){
    const site=s.valleySite;
    race.warp(3,s.i-start-78);
    race.cars.length=0;race.carsBySeg.clear();race.state='race';race.playerX=0;
    if(site.br){race.forkSide=site.br;race.viewSide=site.br;race.viewLock=1;}
    view.render(race);
    const withSite=fb.data.slice();
    s.valleySite=undefined;
    try {view.render(race);} finally {s.valleySite=site;}
    let pixels=0;
    for(let i=0;i<withSite.length;i++)if(withSite[i]!==fb.data[i])pixels++;
    const logical=pixels/ctx.profile.scale**2;
    assert.ok(logical>=100,mode+' '+site.kind+' only '+logical+' logical pixels');
    count++;
  }
  assert.equal(count,9);
  console.log(mode,count,'landmarks visible');
}
for(const mode of ['classic','plus'])landmarks(mode,new m.Track([0,5,8,9,10]));

// Check both lane extremes against the actual composited frame. Draw once
// without the two icons, with exactly the same sampling scale. This measures
// the symbols still in sight after terrain, weather and nearby props.
async function sightLines() {
  const {build}=await import('esbuild');
  const {pathToFileURL}=await import('node:url');
  const file=resolve(process.argv[2]??'output/death-valley/qa','choice.mjs');
  await build({stdin:{contents:"export {drawForkPanel} from './src/game/ui';",loader:'ts',resolveDir:process.cwd()},
    bundle:true,platform:'node',format:'esm',outfile:file});
  const {drawForkPanel}=await import(pathToFileURL(file));
  const track=new m.Track([0,5,8,9,10]);
  for(const mode of ['classic','plus']){
    const bank=banks[mode],ctx=m.createRenderContext(mode),fb=ctx.fb,k=ctx.profile.scale,p=new m.Renderer(ctx,bank);
    const race=new m.Race(track);
    const original=p.forkSign.bind(p),blank={...bank.get('fork_sign'),mip:undefined};
    for(const f of track.forks.slice(2,4)){
      const sign=track.segs.slice(f.start-310,f.start).find(s=>s.sprites.some(q=>q.destinations));
      for(const lane of [-.75,.75]){
        let visible=0,covered=0;
        for(let distance=26;distance<=108;distance+=2){
          race.warp(f.col,sign.i-distance-track.stages[f.col].startSeg);
          race.cars.length=0;race.carsBySeg.clear();race.state='race';race.playerX=lane;
          p.forkSign=()=>blank;
          p.render(race);const base=fb.data.slice();
          p.forkSign=original;
          p.render(race);const view=fb.data.slice();
          drawForkPanel(ctx.logical,bank,race,p.time);
          // Count the two symbols separately, excluding the moving weather.
          const center=fb.w/2+(sign.cx1+sign.sprites.find(q=>q.destinations).x*road-race.camWorldX)*sign.S1;
          let l=0,r=0;
          for(let j=0;j<view.length;j++)if(base[j]!==view[j]){
            if(j%fb.w<center)l++;else r++;
            if(view[j]!==fb.data[j])covered++;
          }
          if(l>=6*k*k&&r>=6*k*k)visible++;
        }
        assert.equal(covered,0);
        assert.ok(visible>=10,mode+' fork '+f.col+' lane '+lane+' both icons in only '+visible+' frames');
        console.log(mode,'fork',f.col,'lane',lane,'frames with both icons',visible,'of 42');
      }
    }
  }
}
await sightLines();
