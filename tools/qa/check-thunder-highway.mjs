// From the repository root, run node tools/qa/check-thunder-highway.mjs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/thunder-highway/qa');
const game=await rendererModule(out),banks=loadBanks(game);
const file=resolve(out,'site-art.mjs');
await build({
  stdin:{contents:`
    export {industrialSite} from './src/game/thunder-industry';
    export {cityBlock} from './src/game/thunder-skyline';
    export {stopArt} from './src/game/thunder-stop';
    export {SPEED_LIMIT,SPEED_CAMERA,RADAR_TRIGGER} from './src/game/thunder';
    export {radarArt} from './src/game/thunder-radar-art';
    export {gradePhysics} from './src/game/grade';
    export {Hud,drawForkPanel} from './src/game/ui';
  `,resolveDir:process.cwd(),loader:'ts'},
  outfile:file,bundle:true,platform:'node',format:'esm'
});
const {industrialSite,cityBlock,stopArt,Hud,drawForkPanel,SPEED_LIMIT,SPEED_CAMERA,RADAR_TRIGGER,radarArt,gradePhysics}=await import(pathToFileURL(file));
const routes=[],results=[],visibility=[],icons=[];
function visit(path){
  const next=game.NEXT[path.at(-1)];
  if(!next.length&&path.includes(5))routes.push(path);
  for(const node of next)visit([...path,node]);
}
visit([0]);
assert.equal(routes.length,8);

const stops=['fuelSign','fuel','truckStop'];
const industry=['switchyard','turbineHall','depot','towTruck'];
const city=['wharf','offices','tenements','crown'];
const billboards=['billboard_a','billboard_b'];
const radius=(art,scale)=>art.w/(art.density??1)*scale*game.SPR_S/(2*game.ROAD_W);
function inspect(track){
  const start=track.stages[1].startSeg,fork=track.forks[1];
  const shots=[],active={},hash=createHash('sha256');
  let gantries=0,minWallGap=Infinity,advance;
  const signs=[],radar=[];
  for(const s of track.segs.slice(start,fork.start)){
    const z=s.i-start,g=s.highway;
    assert.equal(g?.z,z);
    hash.update(JSON.stringify([s.curve,s.y1,s.y2,s.sprites,g]));
    let occupied=false;
    function checkPad(name,prop,art){
      assert.ok(!occupied,'Two sites share segment +'+z);
      occupied=true;
      const half=radius(art,prop.scale),wall=prop.x<0?s.wallOff:s.wallROff;
      const edge=Math.abs(prop.x)-half;
      assert.ok(edge>wall&&edge>1.18,`${name} at +${z} crosses the wall or road edge`);
      minWallGap=Math.min(minWallGap,edge-wall);
      for(const other of s.sprites){
        if(other===prop||other.x*prop.x<=0)continue;
        const otherArt=banks.classic.get(other.name);
        assert.ok(Math.abs(other.x-prop.x)>half+radius(otherArt,other.scale),`${name} overlaps ${other.name} at +${z}`);
      }
    }
    if(g.site){
      const site=g.site,name=site.kind;
      assert.ok(industry.includes(name)||city.includes(name)||stops.includes(name));
      assert.ok(!site.hit);
      assert.equal(g.apron,Math.sign(site.x),'Hardstand on wrong side at +'+z);
      const art=industry.includes(name)?industrialSite:stops.includes(name)?stopArt:cityBlock;
      checkPad(name,site,art(name,1));
      assert.equal(art(name,1).w*2,art(name,2).w);
      shots.push({name,s,field:'site'});
    }
    if(g.tower===0)shots.push({name:'bridge',s,field:'tower'});
    for(const p of s.sprites){
      if(p.hit){
        active[p.name]=(active[p.name]??0)+1;
        if(p.name==='hwy_sign'){
          assert.ok(!g.bridge,'Sign inside cable fan');
          if(g.radar){
            radar.push(g.radar);
            assert.equal(p.hit,(g.radar==='limit'?11:18)*p.scale*game.SPR_S/game.ROAD_W);
            if(g.radar==='camera')assert.equal(z,SPEED_CAMERA);
            else assert.ok(z<RADAR_TRIGGER-120);
          }else {
            assert.equal(p.hit,18*p.scale*game.SPR_S/game.ROAD_W);
            assert.ok(!signs.length||z-signs.at(-1)>500);
            signs.push(z);
          }
          assert.ok(Math.abs(p.x)-p.hit>=1.40 && Math.abs(p.x)+p.hit<(p.x>0?s.wallROff:s.wallOff));
          const nearby=track.segs.slice(s.i-5,s.i+6);
          assert.ok(!nearby.some(t=>t.sprites.some(o=>o!==p&&o.hit&&o.x*p.x>0)),'Conflicting hit at +'+z);
        }else {
          const width={hwy_lamp_lit:10,sign_left:6,sign_right:6,crowd:60}[p.name];
          assert.ok(Math.abs(p.hit-width*p.scale*game.SPR_S/(2*game.ROAD_W))<1e-8,'Contact width '+p.name);
        }
        assert.equal(p.y,0);
        // Spectators at the checkpoint use a separate crowd strip.
        if(p.name!=='crowd')assert.ok(Math.abs(p.x)-p.hit>=1.18,'Road clearance at +'+z);
      }
      if(p.name==='gantry')gantries++;
      if(p.name.startsWith('billboard_')){
        assert.equal(p.hit,0);assert.equal(p.y,0);
        checkPad(p.name,p,banks.classic.get(p.name));
        shots.push({name:p.name,s,p});
      }
      if(p.destinations){
        assert.ok(!advance);assert.equal(p.name,'fork_sign');assert.equal(p.hit,0);
        assert.deepEqual(p.destinations,[fork.left,fork.right]);
        assert.ok(s.i<fork.start-240,'Clear the advance sign before the HUD appears');
        advance={s,p};
      }
    }
  }
  assert.ok(advance);
  assert.deepEqual(radar,['limit','camera']);
  assert.ok(signs.length>=3&&signs.length<=7);
  assert.ok(!active.barrier&&!active.pylon);
  assert.equal(active.sign_right,15);
  assert.equal(active.sign_left,9);
  assert.equal(active.crowd,2);
  assert.ok(active.hwy_lamp_lit>300&&active.hwy_lamp_lit<980);
  assert.equal(gantries,10);
  const count=name=>shots.filter(q=>q.name===name).length;
  assert.equal(count('bridge'),2);
  assert.equal(shots.filter(q=>q.p).length,2);
  for(const name of [...industry,...billboards,...stops,'crown','wharf'])assert.equal(count(name),1,name);
  for(const name of ['offices','tenements'])assert.ok(count(name)>0,name);
  const signature=hash.digest('hex');
  results.push({path:track.path,segments:fork.start-start,active,gantries,minWallGap,signature});
  return {start,shots,advance,signature};
}

function changed(a,b){
  let pixels=0;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])pixels++;
  return pixels;
}

// A fresh renderer also resets the rain particles, flash and puddle history.
// The control image must still be identical after putting the landmark back.
function frame(race,mode,advance,hideIcon){
  const random=Math.random,seed=race.seed;
  let state=913,layer;
  try{
    Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const ctx=game.createRenderContext(mode),bank=banks[mode];
    const renderer=new game.Renderer(ctx,bank);
    renderer.time=4;
    if(advance){
      const sprite=renderer.sprite.bind(renderer),sign=renderer.forkSign.bind(renderer);
      // Sample the sign immediately after drawing it, before closer objects
      // and rain cover the pixels. Only remove the requested icon on this sign.
      renderer.sprite=(p,...args)=>{
        if(p!==advance)return sprite(p,...args);
        if(hideIcon){
          const filtered=Object.create(bank);
          filtered.get=name=>name===hideIcon?undefined:bank.get(name);
          const clean=new game.Renderer(ctx,filtered);
          renderer.forkSign=clean.forkSign.bind(clean);
        }
        sprite(p,...args);
        renderer.forkSign=sign;
        layer=ctx.fb.data.slice();
      };
    }
    renderer.render(race);
    new Hud().draw(ctx.logical,race,false,4);
    drawForkPanel(ctx.logical,bank,race,4);
    return {image:ctx.fb.data,layer,scale:ctx.profile.scale};
  }finally{
    Math.random=random;
    race.seed=seed;
  }
}
function camera(race,offset){
  race.warp(1,offset);race.state='race';race.playerX=0;
  race.cars.length=0;race.carsBySeg.clear();
}
function without(race,mode,{s,p,field}){
  const sprites=s.sprites,original=field&&s.highway[field];
  try{
    if(p)s.sprites=sprites.filter(q=>q!==p);
    else s.highway[field]=undefined;
    return frame(race,mode);
  }finally{
    if(p)s.sprites=sprites;
    else s.highway[field]=original;
  }
}
function measure(track,{shots,start,advance},mode){
  const race=new game.Race(track);
  for(const shot of shots){
    const {name,s}=shot,z=s.i-start;
    let best;
    for(const distance of [46,61,78]){
      camera(race,z-distance);
      const full=frame(race,mode),empty=without(race,mode,shot);
      assert.equal(changed(full.image,frame(race,mode).image),0,'Unstable weather at +'+z);
      const pixels=changed(full.image,empty.image),logical=pixels/full.scale**2;
      if(!best||logical>best.logical)best={mode,name,z,distance,pixels,logical};
    }
    visibility.push(best);
  }
  const {s,p}=advance;
  assert.deepEqual(p.destinations.map(dest=>game.THEMES[dest].icon),['icon_desert','icon_vineyard']);
  for(const distance of [46,55,64]){
    camera(race,s.i-start-distance);
    const full=frame(race,mode,p);
    assert.ok(full.layer);
    for(const dest of p.destinations){
      const name=game.THEMES[dest].icon;
      const masked=frame(race,mode,p,name);
      const projected=changed(full.layer,masked.layer),pixels=changed(full.image,masked.image);
      icons.push({mode,name,distance,pixels,projected,logical:pixels/full.scale**2,fraction:projected?pixels/projected:0});
    }
    assert.equal(changed(full.image,frame(race,mode,p).image),0);
  }
}

// Cross the real detector, including a slow frame that skips the sample
// segment. Check the displayed speed rather than the pre-update speed.
function speedTrap(track){
  const results=[];
  assert.equal(SPEED_LIMIT,120);
  for(const [target,dt] of [[119,1/240],[120,1/240],[121,1/240],[280,1/20]]){
    const r=new game.Race(track);
    camera(r,RADAR_TRIGGER-game.PLAYER_Z/game.SEG_LEN-.08);
    const grade=gradePhysics(r.roadGrade(r.playerZ));
    r.speed=game.MAX_SPEED*target/game.KMH_AT_MAX-(game.DECEL+grade.acceleration)*dt;
    const input={steer:0,throttle:0,brake:0};
    r.update(dt,input);
    assert.equal(r.kmh,target);
    assert.equal(r.radarPhoto?.kmh,target>SPEED_LIMIT?target:undefined);
    const shot=r.radarPhoto;
    results.push({kmh:r.kmh,dt,flashed:!!shot});
    for(let i=0;i<60;i++)r.update(1/60,{...input,throttle:1});
    assert.equal(r.radarPhoto,shot,'A single pass must not expose another photo');
    r.warp(1,0);assert.equal(r.radarPhoto,undefined);
  }
  for(const mode of ['classic','plus']){
    const ctx=game.createRenderContext(mode),r=new game.Race(track);
    const view=new game.Renderer(ctx,banks[mode]),d=ctx.profile.scale;
    assert.ok(changed(radarArt('camera',d).data,radarArt('flash',d).data)>0);
    camera(r,RADAR_TRIGGER-game.PLAYER_Z/game.SEG_LEN-.1);
    r.speed=game.MAX_SPEED*.9;
    r.update(1/60,{steer:0,brake:0,throttle:1});
    view.render(r);
    const print=view.radarPrint.photo;
    assert.ok(print);
    const first=print.data.slice();
    r.runTime+=.6;r.speed*=.5;view.render(r);
    assert.equal(view.radarPrint.photo,print);
    assert.deepEqual(print.data,first,'Exposure should freeze the original car and speed');
    r.runTime+=2.2;view.render(r);
    assert.equal(view.radarPrint.photo,undefined);
  }
  return results;
}

// All continuations use the same highway. Verify that property on all eight
// routes before rendering a representative of that identical main section.
const reference=new game.Track(routes[0]),record=inspect(reference);
for(const path of routes.slice(1))assert.equal(inspect(new game.Track(path)).signature,record.signature);
for(const mode of ['classic','plus'])measure(reference,record,mode);
const radar=speedTrap(reference);
writeFileSync(resolve(out,'report.json'),JSON.stringify({results,visibility,icons,radar},null,2));
// Logical pixel counts make both profiles meet the same visibility floor.
// The sign must retain both destination glyphs at each approach distance.
for(const v of visibility)assert.ok(v.logical>=150,`${v.mode} ${v.name} at +${v.z}: ${v.logical} logical pixels`);
for(const v of icons)assert.ok(v.logical>=5&&v.fraction>=.75,`${v.mode} ${v.name} at ${v.distance}: ${v.pixels}/${v.projected}`);
console.log('PASS Thunder Highway,',results.length,'routes,',visibility.length,'landmarks,',icons.length,'icon checks,',radar.length,'speed checks');
