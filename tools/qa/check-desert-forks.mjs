// From the repository root, run node tools/qa/check-desert-forks.mjs.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {rendererModule,loadBanks,saveFrame} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/painted-desert/forks');
const m=await rendererModule(out),banks=loadBanks(m);
const file=resolve(out,'hud.mjs');
await build({stdin:{contents:"export {Hud,drawForkPanel} from './src/game/ui';",resolveDir:process.cwd(),loader:'ts'},
  outfile:file,bundle:true,format:'esm',platform:'node'});
const {Hud,drawForkPanel}=await import(pathToFileURL(file));
const paths={8:[0,5,8,9,10],6:[0,5,6,7,13],9:[0,5,8,9,10],11:[0,5,8,11,13]};
const valley=new m.Track(paths[9]),pass=new m.Track(paths[11]),vineyard=new m.Track(paths[6]);
const reference={8:valley,6:vineyard,9:valley,11:pass};
const lanes=[-.75,.75];

function camera(race,f,i,lane,br=0){
  race.warp(f.col,i-race.track.stages[f.col].startSeg);
  race.state='race';race.playerX=lane;
  race.cars.length=0;race.carsBySeg.clear();
  race.forkSide=br;race.viewSide=br;race.viewLock=Math.abs(br);
}

// Use a fresh renderer and repeatable weather for each control image.
// Suppress just one icon on the advance board or one warning chevron.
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

function advance(f,mode){
  const race=new m.Race(valley);
  const signs=valley.segs.slice(f.start-450,f.start).flatMap(s=>
    s.sprites.filter(p=>p.destinations).map(p=>({p,i:s.i})));
  assert.equal(signs.length,1);
  const [{p,i}]=signs;
  assert.deepEqual(p.destinations,[f.left,f.right]);
  assert.equal(p.hit,0);
  assert.ok(i<=f.start-270);
  const board=banks[mode].get('fork_sign');
  const width=board.w/(board.density??1)*p.scale*m.SPR_S/m.ROAD_W;
  const clearance=f.left===8?valley.segs[i].wallOff:1.4;
  assert.ok(Math.abs(p.x)-width/2>clearance,'board projects onto the shoulder or barrier');
  race.speed=m.MAX_SPEED;
  if(f.left===9)race.gust=.46; // strongest dust haze
  for(const lane of lanes){
    const counts=[];
    for(let d=36;d<=78;d+=6){
      camera(race,f,i-d,lane);
      const full=frame(race,mode);
      assert.equal(full.panel,0,'panel already open at the advance sign');
      if(d===54){
        assert.equal(diff(full.fb.data,frame(race,mode).fb.data),0,'nondeterministic control');
        saveFrame(full.fb,resolve(out,mode+'-advance-'+f.col+'-'+lane+'.png'));
      }
      const icons=p.destinations.map(dst=>frame(race,mode,p,m.THEMES[dst].icon));
      counts.push(icons.map(icon=>diff(full.fb.data,icon.fb.data)/full.scale**2));
    }
    camera(race,f,f.start-150,lane);
    assert.ok(frame(race,mode).panel>0,'missing choice panel');
    const visible=counts.filter(pair=>pair.every(n=>n>=6)).length;
    console.log(mode,'fork',f.col,'lane',lane,'both icons',visible,'of',counts.length);
    assert.equal(visible,counts.length,JSON.stringify(counts));
  }
}

function warnings(f,br,mode){
  const dst=br<0?f.left:f.right,t=reference[dst],race=new m.Race(t);
  const bend=t.segs.slice(f.end,f.end+100).find(s=>Math.abs(s.curve)>2.8);
  const arrows=t.segs.slice(f.start,f.end).flatMap(s=>
    s.sprites.filter(p=>p.name.startsWith('sign_')&&p.br===br).map(p=>({p,i:s.i})));
  assert.deepEqual(arrows.map(a=>a.i-f.gate),dst===8?[203]:dst===6?[217]:[188,228]);
  for(const {p,i} of arrows){
    assert.equal(p.name,bend.curve<0?'sign_left':'sign_right');
    assert.ok(!p.flip&&p.x*bend.curve<0&&Math.abs(p.x)>1.5);
    for(const lane of lanes){
      camera(race,f,i-36,lane,br);
      const full=frame(race,mode),masked=frame(race,mode,p);
      const pixels=diff(full.fb.data,masked.fb.data)/full.scale**2;
      assert.ok(pixels>=10,mode+' arrow to '+dst+' at '+i+' lane '+lane+' pixels '+pixels);
    }
  }
}

function chooseLate(f,br){
  const dst=br<0?f.left:f.right,other=br<0?f.right:f.left;
  const t=new m.Track(paths[other]),ref=reference[dst],race=new m.Race(t);
  const nose=t.segs[f.nose];
  // The pending choice may change the checkpoint time, never the two roads.
  for(let i=f.start;i<f.end;i++){
    const a=t.segs[i],b=ref.segs[i];
    for(const p of a.sprites){
      if(p.name.startsWith('sign_'))assert.ok(p.br===1||p.br===-1,'warning left on the centre line');
      if(p.br===1&&a.forkLand.right.snow>=.36)
        assert.doesNotMatch(p.name,/^(cactus|saguaro|desert_bush|tumbleweed|red_rock)$/);
    }
    for(const key of ['fo','forkLand','curve','y1','y2','sprites','landscape'])
      assert.deepEqual(a[key],b[key],key+' depends on the planned route at '+i);
  }
  camera(race,f,f.nose-m.PLAYER_Z/m.SEG_LEN-.1,br);
  assert.equal(race.forkSide,0);
  assert.equal(t.path[f.col+1],other);
  race.speed=m.MAX_SPEED;
  race.update(1/60,{steer:0,brake:0,throttle:1});
  assert.equal(race.forkSide,br);
  assert.equal(t.path[f.col+1],dst);
  assert.equal(t.segs[f.nose],nose);
  assert.deepEqual(t.segs[f.gate].gate,ref.segs[f.gate].gate);
  for(let i=f.end;i<f.end+128;i++){
    const a=t.segs[i],b=ref.segs[i];
    assert.equal(a.theme,dst);
    for(const key of ['curve','y1','y2','sprites','landscape'])
      assert.deepEqual(a[key],b[key],'late choice to '+dst+' changed '+key+' at '+i);
  }
}

for(const f of valley.forks.slice(1,3)){
  for(const mode of ['classic','plus']){
    advance(f,mode);
    for(const br of [-1,1])warnings(f,br,mode);
  }
  for(const br of [-1,1])chooseLate(f,br);
}
console.log('PASS Painted Desert signs, both approaches and four last-moment choices');
