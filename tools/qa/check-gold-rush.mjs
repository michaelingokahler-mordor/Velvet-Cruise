// Run from the repository root with npm run qa:gold.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/gold-rush/qa');
const m=await rendererModule(out),banks=loadBanks(m);
const routes=[];
function visit(path) {
  const dst=path.at(-1);
  if(dst===12)routes.push(path);
  for(const n of m.NEXT[dst])visit([...path,n]);
}
visit([0]);
assert.equal(routes.length,4);

function inspect(t) {
  const start=t.stages[4].startSeg,road=t.segs.slice(start,t.goalSeg+1),f=t.forks[3];
  const advance=t.segs.slice(f.start-460,f.start).filter(s=>s.sprites.some(p=>p.destinations));
  assert.equal(advance.length,1);
  assert.ok(f.start-advance[0].i>=270,'pass the sign before opening the choice panel');
  const sites=road.filter(s=>s.goldSite);
  const byKind=new Map(sites.map(s=>[s.goldSite.kind,s]));
  for(const kind of ['hoist','points','engine','tank','station','buffer','stable','smith','store','hotel','sheriff','post','bank','saloon','coach','tower']){
    assert.ok(byKind.has(kind),'missing '+kind);
  }
  assert.equal(byKind.size,sites.length,'unique town landmarks');
  assert.ok(byKind.get('tower').i>t.goalSeg-140);
  assert.ok(byKind.get('coach').i<byKind.get('bank').i);
  assert.ok(byKind.get('bank').i-byKind.get('coach').i<90);
  assert.ok(byKind.get('coach').goldSite.x>0&&byKind.get('bank').goldSite.x>0);
  const plots=road.flatMap((s,z)=>(s.rangePlots??[]).map(p=>({z,...p})));
  const camps=plots.filter(p=>p.kind==='camp');
  assert.equal(camps.length,10);
  assert.equal(camps.reduce((n,p)=>n+[2,1,3,1][p.variant],0),17);
  const gates=plots.filter(p=>p.kind==='gate');
  assert.equal(gates.length,4);
  const portal=byKind.get('corral');
  for(const p of [...gates,{...portal.goldSite,z:portal.i-start}]){
    const fence=road[p.z].landscape[p.x>0?'right':'left'].gold.fence;
    const hinge=Math.abs(p.x)*m.ROAD_W-p.width/2+10.5*p.scale*m.SPR_S;
    assert.ok(fence?.gate&&fence.bay===0&&Math.abs(fence.x-hinge)<.01,'gate detached at '+p.z);
  }
  const fences=road.flatMap(s=>[s.landscape.left.gold.fence,s.landscape.right.gold.fence]).filter(Boolean);
  assert.equal(fences.filter(f=>!f.bay).length,8);
  assert.equal(fences.filter(f=>f.gate).length,5);
  assert.equal(fences.length,910);

  const rail=z=>road[z].landscape.left.gold.rail;
  const pos=kind=>byKind.get(kind).i-start;
  const shed=plots.find(p=>p.kind==='goods'&&p.variant===2);
  const line=['points','engine','tank','station','buffer'].map(pos);
  assert.ok(line.every((z,i)=>!i||z>line[i-1]));
  assert.ok(shed.z>pos('tank')&&shed.z<pos('station'));
  const toe=rail(pos('points'));
  assert.equal(toe.siding,toe.main);
  const shedDoor=Math.abs(shed.x)+(160-132)*shed.scale*m.SPR_S/m.ROAD_W;
  assert.ok(Math.abs(rail(shed.z).siding-shedDoor)<.01,'spur misses occupied bay');
  for(let z=pos('points');z<=pos('buffer');z++){
    const track=rail(z);
    assert.ok(track&&Math.abs(track.main-rail(z-1).main)<.1,'missing main line at '+z);
    if(z<=shed.z)assert.ok(Number.isFinite(track.siding)&&track.siding>=track.main);
    if(z>=pos('engine')&&z<pos('engine')+43)assert.equal(track.siding,Math.abs(byKind.get('engine').goldSite.x));
  }
  assert.equal(rail(pos('buffer')).main,Math.abs(byKind.get('buffer').goldSite.x));
  for(const kind of ['station','tank','porter']){
    const track=rail(pos(kind)),site=byKind.get(kind).goldSite;
    assert.ok(Math.abs(site.x)-site.width/(2*m.ROAD_W)>(track.siding??track.main)+.8,kind+' on track');
  }
  const cattle=plots.filter(p=>p.kind==='cattle');
  const town=plots.filter(p=>p.kind==='town'||p.kind==='home'||p.kind==='goods');
  assert.ok(cattle.length>=10&&new Set(cattle.map(p=>p.variant)).size===4);
  assert.ok(cattle.some(p=>p.x<0)&&cattle.some(p=>p.x>0));
  assert.ok(town.filter(p=>p.z<3700).length>=8);
  assert.ok(town.filter(p=>p.z>=5100).length>=40);
  assert.equal(new Set(town.filter(p=>p.kind==='town').map(p=>p.variant)).size,8);
  for(const p of [...cattle,byKind.get('herd').goldSite]){
    assert.ok(p.scale<=3.25&&Math.abs(p.x)-p.width/(2*m.ROAD_W)>=4.5,'cattle size or setback');
  }
  for(const p of plots){
    const section=p.x>0?road[p.z].landscape.right:road[p.z].landscape.left;
    const mid=Math.abs(p.x)*m.ROAD_W;
    assert.ok(mid-p.width/2>=section.points[2].x-.01&&mid+p.width/2<=section.points[3].x+.01,'plot width '+p.kind+' at '+p.z);
    assert.equal(p.y,section.points[2].h);
    if(section.gold.rail)assert.ok(mid-p.width/2>(section.gold.rail.main+.8)*m.ROAD_W||mid+p.width/2<(section.gold.rail.main-.8)*m.ROAD_W,p.kind+' fouls main line at '+p.z);
    if(p.kind==='scrub')assert.equal(section.gold.path,0);
  }
  const props=road.flatMap(s=>s.sprites),lamps=props.filter(p=>p.name==='gas_lamp_lit');
  assert.ok(lamps.length>=12&&lamps.length<90);
  assert.ok(!props.some(p=>['saloon_lit','store_lit','water_tower'].includes(p.name)));
  let solids=0;
  for(const [z,s] of road.entries()){
    if(z<4100)assert.ok(!s.sprites.some(p=>p.name==='gas_lamp_lit'));
    assert.ok(s.soft||!s.wallH,'hidden collision wall at '+z);
    for(const g of [s.landscape.left,s.landscape.right]){
      assert.ok(g.cutting===0&&g.points.every(p=>p.h<m.CAM_H),'blocked view at '+z);
      if(g.gold.fence)assert.ok(z>=1500&&z<=3500&&g.gold.fence.x>3.4*m.ROAD_W);
      assert.ok(g.points.every((p,i)=>Number.isFinite(p.h)&&p.h>=0&&(!i||g.points[i-1].x<p.x)),'terrain at '+z);
    }
    for(const p of s.sprites){
      if(p.hit<=0||p.name==='crowd')continue;
      solids++;
      const spr=banks.classic.get(p.name);
      assert.ok(Math.abs(p.x)-p.hit>=1.4&&p.hit<=spr.w*m.SPR_S*p.scale/(2*m.ROAD_W),'visible limits '+p.name+' at '+z);
      assert.ok(p.x>0?p.x+p.hit<3.2:-p.x+p.hit<s.wallOff);
      assert.equal(p.y,0);
      if(p.name.startsWith('sign_'))assert.ok(!s.sprites.some(v=>v!==p&&v.x*p.x>0));
    }
    const o=s.goldSite;
    if(!o)continue;
    const g=o.x>0?s.landscape.right:s.landscape.left;
    const edge=Math.abs(o.x)*m.ROAD_W;
    assert.ok(edge-o.width/2>=g.points[2].x-.01&&edge+o.width/2<=g.points[3].x+.01,'foot of '+o.kind);
    assert.ok(g.points[2].h===g.points[3].h&&g.points[2].h===o.y);
  }
  // Repeat the three steering manoeuvres that crashed with visible gaps.
  for(const [z,from,side] of [[107,81,1],[185,145,-1],[1125,1091,-1]]){
    const r=new m.Race(t);r.warp(4,from);r.state='race';r.cars.length=0;r.carsBySeg.clear();
    r.speed=m.MAX_SPEED*.62;r.playerX=.75*side;
    for(let k=0;k<45&&r.playerSeg.i<=start+z;k++) {
      r.update(1/60,{steer:.6*side,throttle:1,brake:0});
      assert.equal(r.crashT,0,'unexpected collision at '+z);
    }
  }
  assert.ok(solids>50);
  return {sites:sites.map(s=>[s.i-start,s.goldSite]),solids,lamps:lamps.length,plots};
}
const reference=new m.Track(routes[0]),record=inspect(reference);
for(const path of routes.slice(1))assert.deepEqual(inspect(new m.Track(path)),record);
console.log('Gold Rush Town',routes.length,'routes,',record.sites.length,'landmarks,',record.solids,'obstacles,',record.lamps,'lanterns');
console.log('Additional scenery',Object.fromEntries([...new Set(record.plots.map(p=>p.kind))].map(k=>[k,record.plots.filter(p=>p.kind===k).length])));

// Compare the real composited frame with a second pass in which only the
// landmark is suppressed. Keep the camera, traffic and game clock fixed.
function visibility(track,mode) {
  const ctx=m.createRenderContext(mode),fb=ctx.fb,d=ctx.profile.scale;
  const r=new m.Race(track),view=new m.Renderer(ctx,banks[mode]);
  const start=track.stages[4].startSeg;
  const samples={};
  for(const s of track.segs.filter(s=>s.goldSite)){
    const site=s.goldSite;
    let peak=0;
    for(const distance of [106,86,66,56,46]){
      r.warp(4,s.i-start-distance);r.cars.length=0;r.carsBySeg.clear();r.state='race';r.playerX=0;
      view.render(r);const frame=fb.data.slice();
      s.goldSite=undefined;
      try{view.render(r);}finally{s.goldSite=site;}
      let delta=0;
      for(let i=0;i<frame.length;i++)if(frame[i]!==fb.data[i])delta++;
      peak=Math.max(peak,delta/(d*d));
    }
    samples[site.kind]=Math.round(peak);
    assert.ok(peak>=75,mode+' '+site.kind+' only '+peak+' logical pixels');
  }
  console.log(mode,'visible pixels',samples);
}
for(const mode of ['classic','plus'])visibility(reference,mode);

async function approachTests(){
  const {build}=await import('esbuild');
  const {pathToFileURL}=await import('node:url');
  const file=resolve(out,'choice.mjs');
  await build({stdin:{contents:"export {drawForkPanel} from './src/game/ui';export {hatPose} from './src/game/gold-rush';",loader:'ts',resolveDir:process.cwd()},
    bundle:true,platform:'node',format:'esm',outfile:file});
  const {drawForkPanel,hatPose}=await import(pathToFileURL(file));
  const poses=[];
  for(let distance=260;distance>=0;distance--){
    const pose=hatPose(distance);
    if(pose!==poses.at(-1))poses.push(pose);
  }
  assert.deepEqual(poses,[0,1,2,3,4,3,2,1,0]);
  for(const src of [9,11]){
    const track=new m.Track([0,5,8,src,12]),f=track.forks[3];
    const sign=track.segs.slice(f.start-460,f.start).find(s=>s.sprites.some(q=>q.destinations));
    const post=sign.sprites.find(q=>q.destinations);
    assert.deepEqual(post.destinations,[f.left,f.right]);
    for(const mode of ['classic','plus']){
      const bank=banks[mode],ctx=m.createRenderContext(mode),fb=ctx.fb,k=ctx.profile.scale,p=new m.Renderer(ctx,bank);
      const race=new m.Race(track);
      const original=p.forkSign.bind(p),blank={...bank.get('fork_sign'),mip:undefined};
      // Freeze snowflakes for a repeatable comparison of the two icons.
      p.weather=()=>{};
      for(const lane of [-.75,.75]){
        let visible=0,covered=0;
        for(let distance=26;distance<=108;distance+=2){
          race.warp(3,sign.i-distance-track.stages[3].startSeg);
          race.cars.length=0;race.carsBySeg.clear();race.state='race';race.playerX=lane;
          p.forkSign=()=>blank;
          p.render(race);const base=fb.data.slice();
          p.forkSign=original;
          p.render(race);const view=fb.data.slice();
          drawForkPanel(ctx.logical,bank,race,p.time);
          const center=fb.w/2+(sign.cx1+post.x*m.ROAD_W-race.camWorldX)*sign.S1;
          let l=0,r=0;
          for(let j=0;j<view.length;j++)if(base[j]!==view[j]){
            if(j%fb.w<center)l++;else r++;
            if(view[j]!==fb.data[j])covered++;
          }
          if(l>=6*k*k&&r>=6*k*k)visible++;
        }
        assert.equal(covered,0);
        assert.ok(visible>=10,mode+' from '+src+' lane '+lane+' both icons in only '+visible+' frames');
        console.log(mode,'from',src,'lane',lane,'frames with both icons',visible,'of 42');
      }
    }
  }
}
await approachTests();
