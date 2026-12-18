// Run from the repository root with npm run qa:neon.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';
const m=await rendererModule(resolve(process.argv[2]??'output/neon-city/qa')),banks=loadBanks(m);
const track=new m.Track(m.GOAL_A_PATH),f=track.forks[3],stage=track.stages[4],start=stage.startSeg;
const road=track.segs.slice(start,track.goalSeg),fork=track.segs.slice(f.start,f.end);
const toWest=new m.Track([0,5,8,9,12]);
const landmarks=t=>t.segs.slice(start-230,t.goalSeg).filter(s=>s.neonSite);
const sites=landmarks(track);
const approach=t=>t.segs.slice(f.start,f.end).map(s=>[s.valleySite,s.neonSite,s.sprites,s.forkLand]);
assert.deepEqual(approach(toWest),approach(track),'preselection changed the visible fork');
assert.equal(sites[0].neonSite.kind,'welcome');
assert.equal(sites[0].neonSite.br,-1);
assert.ok(fork.some(s=>s.valleySite?.kind==='garage'&&s.i<sites[0].i));
assert.deepEqual(sites.filter(s=>!['garden','star'].includes(s.neonSite.kind)).map(s=>s.neonSite.kind),
  ['welcome','gas','diner','cinema','wheel','hotel']);
const inventory=t=>t.segs.slice(start).map(s=>[s.neon,s.neonSite,s.bL,s.bR,s.wallH,s.wallRH,s.wallOff,s.wallROff,s.sprites]);
toWest.choose(4,10);
assert.deepEqual(inventory(toWest),inventory(track),'late choice changed city');
assert.equal(stage.midSeg-start,3600);
assert.equal(track.goalSeg-start,7745);
const entries=road.filter(s=>s.tunnel&&!track.segs[s.i-1].tunnel);
const exits=road.filter(s=>!s.tunnel&&track.segs[s.i-1].tunnel);
assert.deepEqual(entries.map(s=>s.neonTunnel),[1,2,3]);
assert.deepEqual(exits.map(s=>s.neon.district),['arcade','boulevard','canyon']);
assert.ok(entries[1].i<stage.midSeg&&entries[2].i>stage.midSeg);
// Walk the full run including the victory coast. Neighbouring buildings may
// vary, but each successive part of the city should grow in both directions.
const finish=track.goalSeg-start;
const cuts=[0,...exits.slice(0,2).map(s=>s.i-start),stage.midSeg-start,4600,exits[2].i-start,6268,6900,finish,finish+450];
for(const side of ['wallH','wallRH']){
  let prev=0;
  const means=[];
  for(let i=1;i<cuts.length;i++){
    const streets=track.segs.slice(start+cuts[i-1],start+cuts[i]).filter(s=>!s.tunnel);
    const floors=streets.filter(s=>s[side]).map(s=>(s[side]-360)/900);
    const mean=floors.reduce((a,b)=>a+b,0)/floors.length;
    assert.ok(mean>prev,side+' height falls at +'+cuts[i-1]);
    if(cuts[i-1]>=6268){
      assert.ok(floors.length>=streets.length*.90,side+' open street at +'+cuts[i-1]);
      assert.ok(Math.min(...floors)>=16);
    }
    if(cuts[i-1]>=finish)assert.ok(Math.min(...floors)>=24);
    means.push(+mean.toFixed(1));prev=mean;
  }
  console.log(side,'mean storeys by district and run-out',means);
}
for(const s of track.segs.slice(start+6268,start+finish+450)){
  assert.ok(!s.neon.water);
  if(s.neonSite?.kind==='garden'||s.neonSite?.kind==='star')
    assert.ok(s.neon.court?.kind==='hotel'&&s.wallOff>Math.abs(s.neonSite.x)+1);
}
const signs=[],boards=[],counts={},blade=p=>p.name.startsWith('neon_blade');
for(const [z,s] of road.entries()){
  const a=s.neon;
  assert.equal(z,a.z);
  if(s.tunnel){
    assert.ok(s.neonTunnel && s.wallH===m.TUN_H && s.wallRH===m.TUN_H);
    assert.ok(s.wallOff===m.TUN_W&&s.wallROff===m.TUN_W);
    assert.ok(s.sprites.every(p=>p.name==='portal'));
    continue;
  }
  assert.equal(!!s.bL,!!s.wallH);
  assert.equal(!!s.bR,!!s.wallRH);
  if(a.water)assert.equal(a.water>0?s.bR:s.bL,0);
  if(a.district==='strip')assert.ok(Math.max(s.wallH,s.wallRH)<=3060);
  if(a.court){
    const c=a.court;
    if(c.kind==='hotel')assert.ok(s.bL&&s.wallOff>c.x+c.width*.55);
    else assert.equal(c.dir>0?s.bR:s.bL,0);
    assert.ok(c.x-c.width/2>=3.4);
    if(!c.distance)assert.equal(c.kind,s.neonSite?.kind);
  }
  for(const p of s.sprites){
    const name=blade(p)?'blade':p.name;
    counts[name]=(counts[name]??0)+1;
    if(name.startsWith('sign_'))signs.push([s,p]);
    if(name==='blade'||name==='neon_billboard_lit'){
      const right=p.x>0,wall=right?s.wallROff:s.wallOff;
      if(name==='blade')assert.ok(a.spill);
      else boards.push([s,p]);
      // The collision footprint only covers the two feet. Check the entire
      // panel, including the frame, at each atlas's actual pixel density.
      for(const mode of ['classic','plus']){
        const art=banks[mode].get(p.name),unit=p.scale*m.SPR_S/(art.density??1);
        const half=art.w*unit/(2*m.ROAD_W),gap=wall-Math.abs(p.x)-half;
        const where=mode+' '+p.name+' at +'+z;
        if(name==='blade'){
          assert.ok(p.y>=1500&&p.y+art.h*unit<=(right?s.wallRH:s.wallH),where+' outside facade');
          assert.ok(Math.abs(gap)<=.005,where+' bracket gap '+gap);
        }else{
          assert.ok(gap>=.10-1e-8,where+' facade clearance '+gap);
          assert.ok(Math.abs(p.x)-half>=1.30-1e-8,where+' intrudes over kerb');
        }
      }
    }
    if(name==='neon_palm_lit')assert.ok(['arcade','boulevard'].includes(a.district));
    if(p.hit>0){
      const wall=p.x>0?s.wallROff:s.wallOff;
      assert.ok(Math.abs(p.x)-p.hit>=1.4 && Math.abs(p.x)+p.hit<wall,name+' at '+z);
      for(const q of road.slice(Math.max(0,z-12),z+1)) {
        assert.ok(!q.sprites.some(o=>o!==p&&o.x*p.x>0&&o.hit>0),'blocked object at '+z);
      }
    }
  }
}
assert.equal(signs.length,40);
assert.equal(boards.length,5);
assert.ok(counts.blade>=8&&counts.blade<100);
assert.ok(counts.city_lamp_lit<300&&counts.neon_palm_lit<150);
assert.equal(counts.neon_arch_lit,3);
for(const z of [412,1132,4072])assert.ok(!road[z].sprites.some(p=>p.name==='hydrant'));
for(const s of entries)for(const q of track.segs.slice(s.i-100,s.i)){
  assert.ok(!q.bR&&!q.bL&&!q.sprites.length,'obstructed entrance at '+s.i);
}
console.log('Approach and city identical after rerouting. Portal spans',entries.map((s,i)=>[s.i-start,exits[i].i-start]),counts);

// Compare the composited view to a second pass without the tested object.
// Keep camera, grade, road markings and light sources fixed between passes.
for(const mode of ['classic','plus']){
  const ctx=m.createRenderContext(mode),fb=ctx.fb,scale=ctx.profile.scale;
  const r=new m.Race(track),view=new m.Renderer(ctx,banks[mode]),sprite=view.sprite.bind(view);
  const position=(s,d,x)=>{
    const col=s.i<start?3:4;
    r.warp(col,s.i-track.stages[col].startSeg-d);
    r.cars.length=0;r.carsBySeg.clear();r.state='race';r.playerX=x;
    if(col===3){r.forkSide=-1;r.viewSide=-1;r.viewLock=1;}
  };
  const measure=disable=>{
    view.render(r);const frame=fb.data.slice();
    const restore=disable();
    try {view.render(r);} finally {restore();}
    let diff=0;
    for(let i=0;i<frame.length;i++)if(frame[i]!==fb.data[i])diff++;
    return diff/(scale*scale);
  };
  const visible={};
  for(const s of sites){
    const site=s.neonSite;
    if(['star','garden'].includes(site.kind))continue;
    let peak=0;
    for(const d of [135,110,90,75,60]){
      position(s,d,0);
      peak=Math.max(peak,measure(()=>{s.neonSite=undefined;return ()=>s.neonSite=site;}));
    }
    assert.ok(peak>=250,mode+' '+site.kind+' only '+peak+' logical pixels');
    visible[site.kind]=Math.round(peak);
  }
  const checkSprite=(s,p,distance,lane,min)=>{
    position(s,distance,lane);
    const area=measure(()=>{
      view.sprite=(inst,...args)=>inst===p?undefined:sprite(inst,...args);
      return ()=>view.sprite=sprite;
    });
    assert.ok(area>=min,mode+' '+p.name+' at '+s.neon.z+' in lane '+lane+' only '+area+' logical pixels');
    return area;
  };
  for(const [s,p] of signs)for(const lane of [-.75,.75])checkSprite(s,p,32,lane,20);
  // On a bend, a nearer facade can also hide the edge of a correctly
  // positioned billboard. Compare its visible area with that wall removed.
  const areas=[];
  for(const [s,p] of boards)for(const lane of [-.75,0,.75]){
    const distance=36,area=checkSprite(s,p,distance,lane,600);
    const [id,h]=p.x>0?['bR','wallRH']:['bL','wallH'];
    const walls=track.segs.slice(s.i-distance,s.i+1).map(q=>[q,q[id],q[h]]);
    for(const [q] of walls)q[id]=q[h]=0;
    try {
      const clear=checkSprite(s,p,distance,lane,600);
      assert.ok(area>=.99*clear,mode+' wall clips billboard at +'+s.neon.z+' in lane '+lane);
    } finally {
      for(const [q,key,height] of walls){q[id]=key;q[h]=height;}
    }
    areas.push(area);
  }
  console.log(mode,boards.length,'billboards clear from three lanes, minimum area',Math.min(...areas));
  // The old layout hid hydrants behind lamp posts. Check their actual drawn pixels.
  const hydrants=[];
  for(const s of road)for(const p of s.sprites){
    if(p.name==='hydrant')hydrants.push(checkSprite(s,p,24,0,3));
  }
  assert.ok(hydrants.length);
  console.log(mode,signs.length,'curve signs visible from both outer lanes.',hydrants.length,
    'hydrants visible from center, minimum area',Math.min(...hydrants),'. Peak landmark pixels',visible);
}
