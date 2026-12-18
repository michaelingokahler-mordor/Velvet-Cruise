// Run from the repository root with npm run qa:lake.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const m=await rendererModule(resolve(process.argv[2]??'output/crystal-lake/qa'));
const banks=loadBanks(m),track=new m.Track([0,1,6,7,13]);
const stage=track.stages[4],start=stage.startSeg,road=track.segs.slice(start,track.goalSeg);
const lake=s=>s.landscape.left.lake;
const sites=road.filter(s=>lake(s).site);
const signs=road.flatMap(s=>s.sprites.filter(p=>/^sign_(left|right)$/.test(p.name)).map(p=>[s,p]));
const props=road.flatMap(s=>s.sprites),named=name=>props.filter(p=>p.name===name);
assert.equal(road.length,7820);
assert.equal(stage.midSeg-start,3660);
assert.equal(signs.length,33);
assert.deepEqual(sites.map(s=>lake(s).site),['shoal','camp','islet','trout','dock','camp','haven']);
const dock=sites.find(s=>lake(s).site==='dock');
assert.equal(lake(dock).z-lake(sites.find(s=>lake(s).site==='trout')).z,40);
// Only the warning for the left bend belongs in front of the landing.
assert.deepEqual(road.slice(lake(dock).z-220,lake(dock).z)
  .flatMap(s=>s.sprites.filter(p=>p.x>0).map(p=>p.name)),['sign_left']);
assert.equal(named('campfire_lit').length,2);
assert.equal(named('rowboat').length,12);
assert.ok(named('lake_spruce').length<140&&named('reeds').length>40);
assert.ok(!props.some(p=>/sea_stack|sea_needle|palm|beach/.test(p.name)));
for(const [z,s] of road.entries()){
  assert.equal(lake(s).z,z);
  assert.ok(s.landscape.left.points.every((p,i,a)=>Number.isFinite(p.h)&&(!i||p.x>a[i-1].x)));
  assert.ok(s.landscape.left.points[1].h===0&&s.landscape.left.points[1].x>=3.2*m.ROAD_W);
  if(z>0)assert.ok(Math.abs(s.beach-road[z-1].beach)<.06,'abrupt shoreline at '+z);
  for(const p of s.sprites)if(p.name==='rowboat'){
    const beam=58*p.scale*m.SPR_S/m.ROAD_W;
    assert.ok(beam>.5&&beam<.7,'dinghy out of scale at '+z);
    assert.ok(p.x-beam/2>1.14+s.beach);
  }
}
console.log('Crystal Lake',road.length,'segments,',named('lake_spruce').length,'spruces,',named('rowboat').length,'boats,',named('reeds').length,'reeds');

// Compare actual rasterized frames after all occlusion, including shared
// warning art. Repeating the unmodified frame must not create differences.
for(const mode of ['classic','plus']){
  const ctx=m.createRenderContext(mode),fb=ctx.fb,d=ctx.profile.scale;
  const r=new m.Race(track),view=new m.Renderer(ctx,banks[mode]),sprite=view.sprite.bind(view);
  const position=(s,distance,x)=>{
    r.warp(4,s.i-start-distance);
    r.cars.length=0;r.carsBySeg.clear();r.state='race';r.playerX=x;
  };
  let hidden;
  view.sprite=(p,...args)=>{if(p!==hidden)sprite(p,...args);};
  function delta(s,p){
    view.render(r);const original=fb.data.slice(),site=lake(s).site;
    if(p)hidden=p;else lake(s).site=undefined;
    try{view.render(r);}finally{hidden=undefined;lake(s).site=site;}
    let n=0;
    for(let i=0;i<original.length;i++)if(original[i]!==fb.data[i])n++;
    return n/(d*d);
  }
  position(dock,120,0);
  assert.equal(delta(dock,{}),0);
  const results=[];
  for(const s of sites){
    const kind=lake(s).site;
    const cabin=kind==='camp'?s.sprites.find(p=>p.name.startsWith('cabin_')):undefined;
    if(kind==='camp')assert.ok(cabin);
    let peak=0;
    for(const distance of (kind==='trout'?[90,100,110]:[175,150,130,110,90,75,60,45])){
      position(s,distance,0);
      peak=Math.max(peak,delta(s,cabin));
    }
    results.push([kind,s.i-start,peak]);
    assert.ok(peak>=(kind==='trout'?12:160),mode+' '+kind+' only '+peak+' visible pixels');
  }
  console.log(mode,results);
  let min=Infinity;
  for(const [s,p] of signs)for(const x of [-.75,0,.75]){
    position(s,32,x);
    const area=delta(s,p);
    min=Math.min(min,area);
    assert.ok(area>=20,mode+' '+p.name+' at '+(s.i-start)+' lane '+x+' only '+area+' pixels');
  }
  console.log(mode,signs.length*3,'curve sign views, minimum logical area',min);
  // Locate the disc and the first highlights on the unobstructed lake
  // before the foreground covers them. Check the complete range of bends.
  const water=view.lakeWater,paint=water.paint.bind(water);
  let axis;
  water.paint=(f,x,t,theme)=>{axis=x;paint(f,x,t,theme);};
  const bright=(x,y)=>(fb.data[y*fb.w+x]&255)>190&&((fb.data[y*fb.w+x]>>>8)&255)>175;
  const count=(l,t,w,h)=>{
    let n=0;
    for(let y=t*d;y<(t+h)*d;y++)for(let x=l;x<l+w*d;x++)if(bright(x,y))n++;
    return n;
  };
  let n=0;
  for(let z=20;z<road.length;z+=78){
    position(road[z],0,0);view.time=z/90;
    view.background(fb,m.THEMES[13],0,0,0);
    assert.ok(axis>160*d&&axis<245*d);
    assert.ok(count(axis-6*d,28,12,12)>55*d*d,'moon at '+z);
    assert.ok(count(axis-10*d,68,20,12)>d*d,'reflection at '+z);
    // Outside the glint path the open lake retains its original palette.
    const theme=m.THEMES[13];
    let navy=0;
    for(let y=78*d;y<94*d;y++)for(let x=0;x<90*d;x++){
      const pixel=fb.data[y*fb.w+x];
      if(pixel===theme.seaA||pixel===theme.seaB)navy++;
    }
    assert.ok(navy>90*16*d*d*.92,'open lake washed out at '+z);
    n++;
  }
  console.log(mode,n,'moon and reflection checks');
}
