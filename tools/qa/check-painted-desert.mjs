// Run from the repository root with npm run qa:desert.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const m=await rendererModule(resolve(process.argv[2]??'output/painted-desert/qa'));
const track=new m.Track(m.GOAL_A_PATH),banks=loadBanks(m);
const start=track.stages[2].startSeg,road=track.segs.slice(start,track.stages[3].startSeg);
const sites=road.filter(s=>s.desertSite),props=road.flatMap(s=>s.sprites);
const signs=road.flatMap(s=>s.sprites.filter(p=>/^sign_(left|right)$/.test(p.name)&&!p.br).map(p=>[s,p]));
const stations=sites.filter(s=>s.desertSite.kind==='station');
assert.equal(stations.length,1);
assert.equal(props.filter(p=>p.name==='gas_station').length,0);
assert.equal(sites.filter(s=>s.desertSite.kind==='arch').length,1);
assert.equal(signs.length,32);
assert.equal(road.length,7430);
assert.equal(track.stages[2].midSeg-start,3360);
const saguaros=props.filter(p=>p.name==='saguaro').length;
assert.ok(saguaros>20&&saguaros<125);
for(const [a,b] of [[1150,1540],[2850,3250],[4600,4850],[6320,6590]]){
  assert.ok(!road.slice(a,b).some(s=>s.sprites.some(p=>p.name==='saguaro')), 'skyline blocked at '+a);
}
const station=stations[0].i-start;
assert.ok(road.slice(station-210,station+80).every(s=>!s.sprites.some(p=>p.x>0)));
for(const side of ['left','right']){
  const land=road.map(s=>s.landscape[side]);
  assert.ok(land[330].desert.wash>.96&&land[1500].desert.wash===0);
  assert.ok(land[5000].desert.pale===0&&land[6800].desert.pale===1);
  assert.ok(land.every(a=>a.points.every((p,i)=>Number.isFinite(p.h)&&(!i||p.x>a.points[i-1].x))));
  assert.ok(land.every(a=>a.points[1].h===0&&a.points[1].x>=3.2*m.ROAD_W));
  if(side==='right')assert.ok(land.slice(station-71,station+13).every(g=>g.points.every(p=>p.h===0)));
}
console.log('Painted Desert',road.length,'segments,',saguaros,'tall cacti,',stations.length,'garage,',sites.length-1,'outcrops');

// Check both components across successive gusts, including the first
// nonzero frame and the entire falling edge. The physics RNG never advances early.
const wind=new m.Race(track);
wind.warp(2,1220);
let pending,seen=0;
for(let i=0;i<60*90;i++){
  const seed=wind.windSeed,ttl=wind.gustT;
  wind.updateWeather(1/60);
  if(ttl>1/60)assert.equal(seed,wind.windSeed);
  const {side,forward}=wind.windCue;
  if(!pending&&wind.gustAmt===0&&Math.hypot(side,forward)>.001)pending={i,side,forward};
  if(pending&&wind.gustAmt>.001){
    const lead=(i-pending.i)/60;
    assert.ok(lead>=.62&&lead<=.69,'gust lead '+lead);
    assert.ok(Math.abs(pending.side*wind.windForward-pending.forward*wind.gust/.46)<1e-8);
    assert.ok(pending.side*wind.gust+pending.forward*wind.windForward>0);
    pending=undefined;
    seen++;
  }
  if(wind.gustDur&&wind.gustT<=wind.gustDur/2)assert.ok(Math.abs(Math.hypot(side,forward)-wind.gustAmt)<1e-10);
}
assert.ok(seen>=8);
console.log(seen,'gusts signalled before the first force, direction preserved');

// Re-render the same view with a single item hidden. Count its contribution
// after the terrain, fog and foreground have all been composited.
for(const mode of ['classic','plus']){
  const ctx=m.createRenderContext(mode),fb=ctx.fb,scale=ctx.profile.scale;
  const r=new m.Race(track),view=new m.Renderer(ctx,banks[mode]),sprite=view.sprite.bind(view);
  const position=(s,d,x)=>{
    const col=s.i-d<start?1:2;
    r.warp(col,s.i-track.stages[col].startSeg-d);
    r.cars.length=0;r.carsBySeg.clear();r.state='race';r.playerX=x;
    if(col===1){r.forkSide=-1;r.viewSide=-1;r.viewLock=1;}
  };
  const measure=disable=>{
    view.render(r);const frame=fb.data.slice();
    const restore=disable();
    try {view.render(r);} finally {restore();}
    let diff=0;
    for(let i=0;i<frame.length;i++)if(frame[i]!==fb.data[i])diff++;
    return diff/(scale*scale);
  };
  const visible=[];
  for(const s of sites){
    const site=s.desertSite;
    let peak=0;
    for(const d of [190,155,130,110,90,75,60]){
      position(s,d,0);
      peak=Math.max(peak,measure(()=>{s.desertSite=undefined;return ()=>s.desertSite=site;}));
    }
    visible.push([s.i-start,site.kind,Math.round(peak)]);
  }
  console.log(mode,visible);
  for(const [z,kind,area] of visible)assert.ok(area>160,kind+' at '+z+' only '+area+' pixels');
  let smallest=Infinity;
  for(const [s,p] of signs)for(const lane of [-.75,0,.75]){
    position(s,32,lane);
    const area=measure(()=>{
      view.sprite=(inst,...args)=>inst===p?undefined:sprite(inst,...args);
      return ()=>view.sprite=sprite;
    });
    smallest=Math.min(smallest,area);
    assert.ok(area>=20,mode+' '+p.name+' at '+(s.i-start)+' lane '+lane+' only '+area+' pixels');
  }
  console.log(mode,signs.length*3,'curve sign views, minimum logical area',smallest);
}
