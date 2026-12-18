// From the repository root, run npm run qa:vineyard.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {rendererModule,loadBanks} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/vineyard-valley/qa');
const game=await rendererModule(out),banks=loadBanks(game);
const file=resolve(out,'vineyard-art.mjs');
await build({
  stdin:{contents:`
    export * from './src/game/vineyard-art';
    export * from './src/game/vineyard-buildings';
    export * from './src/game/snowcap';
    export {coveHeight} from './src/game/cove';
  `,resolveDir:process.cwd(),loader:'ts'},
  outfile:file,bundle:true,platform:'node',format:'esm'
});
const {vineyardSprite,vineyardBuilding,coveHeight,alpineArt}=await import(pathToFileURL(file));
const routes=[],results=[],contacts=[],visibility=[];
function visit(path){
  const next=game.NEXT[path.at(-1)];
  if(!next.length&&path.includes(6))routes.push(path);
  for(const node of next)visit([...path,node]);
}
visit([0]);
assert.equal(routes.length,8);

function valley(track) {
  const start=track.stages[2].startSeg, fork=track.forks[2];
  const shots={}, rows=[0,0], frontages=new Set();
  let active=0, mirrored=0, logs=0, converted=0;
  const bank=banks.classic;
  const note=(name,s,p)=>{assert.ok(!shots[name],'Duplicate '+name);shots[name]={s,p};};
  for(const s of track.segs.slice(start,fork.start)){
    for(const p of s.sprites){
      const right=p.x>0,ground=right?s.landscape.right:s.landscape.left;
      const v=ground.vineyard;
      if(p.hit&&p.name==='vines'){
        active++;
        assert.equal(p.hit,.5);
        assert.equal(p.y,0);
        if(Math.abs(p.x)<2.1)frontages.add(v.verge);
      }
      if(!p.hit&&/^(vines|winery|vineyard_tractor|olive|stone_pine|cypress_tall|point_rock_c|bush_e)$/.test(p.name)){
        const x=Math.abs(p.x)*game.ROAD_W;
        assert.ok(Math.abs(coveHeight(ground,x)-p.y)<1e-5,'Ground contact at '+s.i);
        if(p.name==='vines')rows[Number(right)]++;
        else if(!right&&s.sprites.some(q=>!q.hit&&q.x>0&&q.name===p.name&&q.scale===p.scale&&q.flip===p.flip))mirrored++;
      }
      if(p.name==='vineyard_tractor'||p.name==='winery'&&!p.hit){
        const k=ground.plotBand,w=p.name==='winery'?152:128;
        const x=Math.abs(p.x)*game.ROAD_W,r=w*p.scale*game.SPR_S*.5;
        assert.equal(ground.plot?.houseSegment,s.i);
        assert.ok(x-r>=ground.points[k].x&&x+r<=ground.points[k+1].x);
        assert.equal(ground.points[k].h,ground.points[k+1].h);
      }
      if(p.name==='vineyard_tractor'){
        assert.equal(p.hit,0);assert.ok(right);note('tractor',s,p);
      }
      if(p.name==='windmill'||p.name==='winery'){
        const art=vineyardSprite(p,v,bank,0,1);
        assert.ok(art&&art!==bank.get(p.name));
        if(art!==vineyardSprite(p,v,bank,1,1))note('mill',s,p);
        for(const kind of ['manor','chapel'])if(art===vineyardBuilding(kind,1))note(kind,s,p);
      }
    }
  }
  for(const s of track.segs.slice(fork.start,fork.end))for(const p of s.sprites){
    if(p.name!=='vines'||p.br!==-1)continue;
    const art=alpineArt(p,s);
    if(art!==p.name)converted++;
    if(art==='snow_log')logs++;
  }
  assert.ok(logs>0&&logs<=4&&converted>=25,'Short timber stack in the snow transition');
  assert.equal(active,track.path[1]===5?7953:7952);
  assert.deepEqual([...frontages].sort(),['bank','gate','stone','straw','vine']);
  assert.ok(rows.every(n=>n>300),'Fields on both hills');
  assert.equal(mirrored,0);
  assert.deepEqual(Object.keys(shots).sort(),['chapel','manor','mill','tractor']);
  results.push({path:track.path,rows,active,mirrored,converted,logs});
  return shots;
}

// Isolate each landmark by removing it for one frame, with the same weather,
// camera and seed. A correctly placed but fully occluded object fails too.
function visible(track,mode,shots){
  const ctx=game.createRenderContext(mode),render=new game.Renderer(ctx,banks[mode]);
  const start=track.stages[2].startSeg, r=new game.Race(track);
  for(const [name,{s,p}] of Object.entries(shots)){
    const offset=s.i-start-({tractor:42,chapel:55,manor:42,mill:42})[name];
    r.warp(2,offset);r.state='race';r.cars.length=0;r.carsBySeg.clear();r.playerX=0;
    const seed=r.seed,sprites=s.sprites;
    render.render(r);
    const full=ctx.fb.data.slice();
    s.sprites=sprites.filter(q=>q!==p);
    r.seed=seed;render.render(r);s.sprites=sprites;
    const pixels=full.reduce((n,c,i)=>n+Number(ctx.fb.data[i]!==c),0);
    assert.ok(pixels>90*ctx.profile.scale**2,name+' visible in '+mode+' at '+offset);
    visibility.push({via:track.path[1],mode,name,offset,pixels});
  }
}

// Reproduce the four original excursions using normal steering and throttle.
// At first impact the car and the offending post must meet in screen space.
// Removing only that vine must prevent the impact at the same tick.
function contact(track,mode,side,target,start){
  const s=track.segs[track.stages[2].startSeg+target],sprites=s.sprites;
  const vine=sprites.find(p=>p.name==='vines'&&p.hit&&p.x*side>1.8&&p.x*side<2);
  assert.ok(vine);
  const ctx=game.createRenderContext(mode),render=new game.Renderer(ctx,banks[mode]);
  const {fb}=ctx,dt=1/60;
  const run=(limit=60)=>{
    const r=new game.Race(track);
    r.warp(2,start);r.state='race';r.playerX=.75*side;r.speed=game.MAX_SPEED*.62;
    r.cars.length=0;r.carsBySeg.clear();
    const collide=r.collide.bind(r);
    let gap;
    r.collide=(...args)=>{
      const ahead=s.i-r.playerZ/game.SEG_LEN;
      if(Math.abs(vine.x-r.playerX)<vine.hit+.145*.8&&ahead>=0&&ahead<=2&&s.sprites.includes(vine)){
        const seed=r.seed;
        render.render(r);const full=fb.data.slice();
        s.sprites=sprites.filter(q=>q!==vine);r.seed=seed;render.render(r);s.sprites=sprites;
        let edge=Infinity,car=-Infinity;
        for(let i=0;i<full.length;i++)if(full[i]!==fb.data[i])edge=Math.min(edge,side*(i%fb.w+.5-fb.w/2));
        const draw=r.drawPlayer;r.drawPlayer=()=>{};r.seed=seed;render.render(r);r.drawPlayer=draw;r.seed=seed;
        for(let i=0;i<full.length;i++)if(full[i]!==fb.data[i])car=Math.max(car,side*(i%fb.w+.5-fb.w/2));
        gap=edge-car-1;
      }
      collide(...args);
    };
    let steps=0;
    while(steps<limit&&!r.crashT&&r.playerSeg.i<=s.i){
      r.update(dt,{steer:side*.52,throttle:1,brake:0});
      steps++;
    }
    return {hit:r.crashT>0,gap,z:r.playerZ,steps};
  };
  const full=run();s.sprites=sprites.filter(q=>q!==vine);
  const control=run(full.steps);s.sprites=sprites;
  assert.ok(full.hit&&!control.hit&&Math.abs(full.z-control.z)<.01,'One isolated contact at '+target);
  assert.ok(Number.isFinite(full.gap)&&full.gap<=0,'Missing visual contact at '+target);
  contacts.push({via:track.path[1],mode,side,target,gap:full.gap});
}

const approaches=new Set();
for(const path of routes){
  const track=new game.Track(path),shots=valley(track);
  if(approaches.has(path[1]))continue;
  approaches.add(path[1]);
  const highway=path[1]===5;
  for(const mode of ['classic','plus']){
    visible(track,mode,shots);
    contact(track,mode,1,highway?883:885,highway?851:853);
    contact(track,mode,-1,highway?3760:6276,highway?3727:6242);
  }
}
writeFileSync(resolve(out,'report.json'),JSON.stringify({results,contacts,visibility},null,2));
console.log('PASS Vineyard Valley,',results.length,'routes,',contacts.length,'contacts,',visibility.length,'landmark checks');
