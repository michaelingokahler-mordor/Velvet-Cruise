// Run from the repository root with node tools/qa/check-lake-forks.mjs.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {rendererModule,loadBanks,saveFrame} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/crystal-lake/forks');
const m=await rendererModule(out),banks=loadBanks(m);
const file=resolve(out,'hud.mjs');
await build({stdin:{contents:"export {Hud,drawForkPanel} from './src/game/ui';",resolveDir:process.cwd(),loader:'ts'},
  outfile:file,bundle:true,format:'esm',platform:'node'});
const {Hud,drawForkPanel}=await import(pathToFileURL(file));
const lanes=[-.75,.75],anchor=m.PLAYER_Z/m.SEG_LEN;
const prefixes=[];
function visit(path){
  if(path.length===4){
    if(m.NEXT[path[3]].includes(13))prefixes.push(path);
  }else for(const dst of m.NEXT[path.at(-1)])visit([...path,dst]);
}
visit([0]);
assert.equal(prefixes.length,6);

function position(race,i,x){
  race.warp(3,i-anchor-race.track.stages[3].startSeg);
  race.state='race';race.playerX=x;race.speed=m.MAX_SPEED;
  race.cars.length=0;race.carsBySeg.clear();
}

// Draw the actual game with its weather and the overlay, then suppress
// one destination icon or a single warning sign. Freeze the snow seed.
function frame(race,mode,prop,icon){
  const random=Math.random,seed=race.seed;
  try{
    let state=913;
    Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const bank=banks[mode],ctx=m.createRenderContext(mode),view=new m.Renderer(ctx,bank);
    view.time=4;
    if(prop){
      const sprite=view.sprite.bind(view);
      if(icon){
        const filtered=Object.create(bank);
        filtered.get=name=>name===icon?undefined:bank.get(name);
        const blank=new m.Renderer(ctx,filtered),sign=view.forkSign.bind(view);
        view.sprite=(p,...args)=>{
          if(p===prop)view.forkSign=blank.forkSign.bind(blank);
          sprite(p,...args);
          view.forkSign=sign;
        };
      }else view.sprite=(p,...args)=>{if(p!==prop)sprite(p,...args);};
    }
    view.render(race);
    new Hud().draw(ctx.logical,race,false,4);
    const before=ctx.fb.data.slice();
    drawForkPanel(ctx.logical,bank,race,4);
    return {fb:ctx.fb,scale:ctx.profile.scale,panel:diff(before,ctx.fb.data)};
  }finally{Math.random=random;race.seed=seed;}
}
function diff(a,b){
  let n=0;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;
  return n;
}

function visibility(t,mode,save){
  const race=new m.Race(t),f=t.forks[3],stage=t.path[3];
  const signs=t.segs.slice(f.start-460,f.start).flatMap(s=>
    s.sprites.filter(p=>p.destinations).map(p=>({p,i:s.i})));
  assert.equal(signs.length,1);
  const [{p,i}]=signs;
  assert.deepEqual(p.destinations,[f.left,f.right]);
  assert.equal(p.hit,0);
  assert.ok(i<=f.start-270);
  const board=banks[mode].get('fork_sign');
  const width=board.w/(board.density??1)*p.scale*m.SPR_S/m.ROAD_W;
  assert.ok(Math.abs(p.x)-width/2>1.4,'board projects onto shoulder');
  const arrows=t.segs.slice(i-180,i).flatMap(s=>
    s.sprites.filter(p=>p.name.startsWith('sign_')).map(p=>({p,i:s.i})));
  assert.equal(arrows.length,3);
  assert.equal(t.segs.slice(f.start,f.end).some(s=>s.sprites.some(p=>p.name.startsWith('sign_'))),false);
  for(const lane of lanes){
    const counts=[],warnings=[];
    for(let d=45;d<=87;d+=6){
      position(race,i-d,lane);
      const full=frame(race,mode);
      assert.equal(full.panel,0,'panel already open at the advance sign');
      if(d===57){
        assert.equal(diff(full.fb.data,frame(race,mode).fb.data),0,'nondeterministic control');
        if(save)saveFrame(full.fb,resolve(out,mode+'-advance-'+stage+'-'+lane+'.png'));
      }
      const icons=p.destinations.map(dst=>frame(race,mode,p,m.THEMES[dst].icon));
      counts.push(icons.map(icon=>diff(full.fb.data,icon.fb.data)/full.scale**2));
    }
    position(race,f.start-150,lane);
    assert.ok(frame(race,mode).panel>0,'missing choice panel');
    for(const a of arrows){
      position(race,a.i-32,lane);
      const full=frame(race,mode),masked=frame(race,mode,a.p);
      warnings.push(diff(full.fb.data,masked.fb.data)/full.scale**2);
    }
    const visible=counts.filter(pair=>pair.every(n=>n>=6)).length;
    console.log(mode,t.path.join('-'),'lane',lane,'icons',visible,'of',counts.length,'arrows',warnings);
    assert.equal(visible,counts.length,JSON.stringify(counts));
    assert.ok(warnings.every(n=>n>=20),'obscured warning '+warnings);
  }
}

function inspect(t,other) {
  const f=t.forks[3],br=f.left===13?-1:1;
  let width=0,shore=0,reeds=0;
  for(let i=f.start;i<f.end;i++){
    const a=t.segs[i],b=other.segs[i],land=a.forkLand;
    for(const key of ['fo','forkLand','curve','y1','y2','sprites','landscape'])
      assert.deepEqual(a[key],b[key],key+' depends on the planned route at '+i);
    if(!land.inlet)continue;
    assert.equal(land.inlet.br,br);
    assert.ok(land.inlet.width>=width&&land.inlet.width-width<.35,'inlet opens smoothly');
    if(shore)assert.ok(Math.abs(shore-land.shore)<.09,'shoreline discontinuity');
    width=land.inlet.width;shore=land.shore;
    for(const p of a.sprites){
      if(p.br!==br||p.x<0)continue;
      assert.ok(p.x<shore&&p.y===0&&!p.hit,'shore occupied by '+p.name);
      assert.match(p.name,/^(reeds|lake_rock)$/);
      if(p.name==='reeds')reeds++;
    }
  }
  assert.ok(width>15&&reeds>=2);
  assert.ok(Math.abs(shore-(1.14+t.segs[f.end].beach))<1e-6,'shore does not join lake');
}

function chooseLate(t,ref){
  const f=t.forks[3],race=new m.Race(t),dst=ref.path[4],br=dst===f.left?-1:1;
  const nose=t.segs[f.nose];
  position(race,f.nose-.1,br);
  assert.equal(race.forkSide,0);
  assert.notEqual(t.path[4],dst);
  race.update(1/60,{steer:0,brake:0,throttle:1});
  assert.equal(race.forkSide,br);
  assert.equal(t.path[4],dst);
  assert.equal(t.segs[f.nose],nose);
  assert.deepEqual(t.segs[f.gate].gate,ref.segs[f.gate].gate);
  for(let i=f.end;i<f.end+128;i++){
    const a=t.segs[i],b=ref.segs[i];
    assert.equal(a.theme,dst);
    for(const key of ['curve','y1','y2','sprites','landscape'])
      assert.deepEqual(a[key],b[key],'late choice to '+dst+' changed '+key+' at '+i);
  }
  // Keep the actual choice and probe the right edge on each inlet segment.
  // The opposite road must retain its own dry verge, even on the inner arm.
  race.viewSide=br;race.viewLock=1;
  for(let i=f.end-1;t.segs[i].forkLand?.inlet;i--){
    const s=t.segs[i],dryEdge=br>0&&s.wallRH>0?s.wallROff-.17:3.2;
    const edge=dst===13?Math.min(3.2,s.forkLand.shore-.1):dryEdge;
    for(const outside of [true,false]){
      race.position=(i+.25-anchor)*m.SEG_LEN;
      race.speed=m.MAX_SPEED;race.scraping=0;
      race.playerX=outside?3.25:edge-.05;
      race.update(1/120,{steer:0,brake:0,throttle:1});
      const where=t.path.join('-')+' at '+(i-f.end);
      assert.equal(race.scraping>0,outside,'unexpected shore contact '+where);
      assert.ok(Math.abs(race.playerX-(outside?edge:edge-.05))<1e-6,'wrong shore limit '+where);
    }
  }
}

for(const prefix of prefixes){
  const other=m.NEXT[prefix[3]].find(q=>q!==13);
  const direct=new m.Track([...prefix,13]),alternate=new m.Track([...prefix,other]);
  inspect(direct,alternate);
  for(const mode of ['classic','plus'])visibility(direct,mode,prefix[1]===1&&prefix[2]===6);
  chooseLate(alternate,direct);
  chooseLate(direct,new m.Track([...prefix,other]));
}
console.log('PASS Crystal Lake, both shore limits, both dry arms and 12 last-moment choices');
