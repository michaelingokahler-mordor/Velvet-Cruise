// Exercise the badge queue, real local awards and scene transitions at 60 Hz.
// Road motion is held at the selected gate. No player storage or network.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadFinale} from './finale-support.mjs';
import {saveFrame} from './plus-render-support.mjs';

const out=resolve(process.argv[2]??'output/finale-badges');
globalThis.window=Object.assign(new EventTarget(),{__VELVET_TEST__:true});
Object.defineProperty(globalThis,'navigator',{value:{webdriver:true,language:'de-DE'},configurable:true});
globalThis.fetch=()=>{throw new Error('Unexpected online request');};
const {m,createScene}=await loadFinale(out);
const course=new m.Track([0,5,8,11,13]), inland=new m.Track([0,5,8,9,10]);
const storageKey='sunset-coast-run.local-badges', report=[];
const settle=()=>new Promise(done=>setImmediate(done));
const saved=()=>JSON.parse(localStorage.getItem(storageKey)).earned;
const times=[62.54,69.42,71.81,74.55,68.84];

async function setup(mode,track,earned=[],hard=false){
  localStorage.clear();
  localStorage.setItem(storageKey,JSON.stringify({earned,counts:{}}));
  const {sc,fb}=createScene({mode,track,letter:'C',mood:65,touchMode:hard});
  const timers=[],shown=[];
  let tick=0,press=false;
  const r=sc.race;
  Object.assign(r,{stage:4,state:'race',countdown:0,stageTimes:times.slice(),score:1462610,
    timer:12,runTime:times.reduce((a,b)=>a+b),update(){}});
  r.diff=sc.diff=m.DIFFS[hard?2:1];
  sc.setMode('race');
  sc.stageClean=sc.runClean=false;
  sc.painter.render=()=>sc.fb.clear(m.rgb(0x160d2b));
  sc.time={delayedCall:(ms,f)=>timers.push({due:tick+Math.round(ms*0.06),f})};
  sc.input2.hit=key=>press&&!hard&&key==='confirm';
  sc.input2.takeTaps=()=>press&&hard?[{x:160,y:100}]:[];
  sc.badges.onShow=(...ids)=>shown.push({tick,mode:sc.mode,ids});
  sc.badges.onChange=()=>sc.syncGoalProgress();
  sc.badges.refresh();
  await settle();
  assert.equal(sc.badges.count,earned.length);
  function frame(confirm=false){
    tick++;
    for(const job of timers)if(job.due===tick)job.f();
    press=confirm;
    sc.update(0,1000/60);
  }
  return {sc,fb,r,shown,frame};
}

async function finish(mode,name,earned,expected,{hard=false,full=false,stack=false}={}){
  const {sc,fb,r,shown,frame}=await setup(mode,course,earned,hard);
  if(stack){
    for(const letter of 'ABDE')sc.goalProgress.record('normal',letter);
    sc.runClean=sc.stageClean=true;
    sc.lady.mood=92;
    r.timer=4;
  }
  r.state='goal';
  sc.onGoal();
  await settle();
  // Immediate persistence, before leaving the road or showing a single award.
  assert.deepEqual(saved().sort(),[...earned,...expected].sort(),name);
  assert.ok(expected.every(id=>sc.badges.has(id)));
  const score=r.score;
  for(let n=0;n<228;n++)frame();
  assert.equal(sc.mode,'ending');
  assert.equal(sc.fin,m.FINALES.C);
  let length=1;
  while(sc.mode==='ending'&&length<1100){frame(!full);length++;}
  assert.equal(sc.mode,'map');
  assert.ok(full?length>=1080:length>=90&&length<=92);
  for(let n=1;n<=64;n++)frame(n===32||n===64);
  assert.equal(sc.mode,'results');
  assert.deepEqual(shown,[],name+' displayed a badge over the finish or map');
  const top=Array.from({length:4},(_,i)=>({rank:i+1,score:4000000-i*500000,displayName:'DRIVER '+(i+1)}));
  sc.result.top=top;
  frame();
  assert.deepEqual(shown.map(e=>e.mode),expected.length?['results']:[]);
  assert.deepEqual(shown.flatMap(e=>e.ids).sort(),[...expected].sort());
  assert.deepEqual(sc.resultBadges.map(b=>b.id).sort(),[...expected].sort());
  assert.equal(sc.badges.toasts.length,0);
  assert.equal(sc.result.score,Math.round(score));
  assert.deepEqual(sc.result.stageTimes,times);
  for(let i=1;i<72;i++)frame();
  saveFrame(fb,resolve(out,mode+'-'+name+'.png'));
  frame(true);
  assert.equal(sc.mode,'name');
  assert.equal(shown.length,expected.length?1:0);
  assert.equal(sc.badges.toasts.length,0);
  report.push({mode,name,length,shown});
}

async function stage(mode,index){
  const {sc,r,frame,shown}=await setup(mode,inland);
  r.stage=index+1;
  r.stageTimes=times.slice(0,r.stage);
  sc.onGate({kind:'stage',stage:index,bonus:30},r);
  await settle();
  assert.ok(sc.badges.has('stage-clear'));
  let frames=0,last=0;
  for(let n=1;n<=550;n++){
    frame();
    if(sc.hud.msgs.some(msg=>msg.y===28)){
      frames++;last=n;
      assert.equal(shown.length,0);
    }
    if(n===355){
      // A new announcement must suspend even an already visible toast.
      const current=sc.badges.toasts[0].t;
      sc.hud.push('CHECKPOINT',undefined,0.3,m.GRAD_SUN,26,2);
      for(let j=0;j<12;j++)frame();
      assert.equal(sc.badges.toasts[0].t,current);
    }
  }
  assert.equal(frames,132);
  assert.equal(shown[0].tick,last+1);
  assert.deepEqual(shown.flatMap(e=>e.ids),index===3?['stage-clear','reach-twilight']:['stage-clear']);
  report.push({mode,stage:m.t(m.THEMES[inland.path[index+1]].nameKey),frames,last,shown});
}

for(const mode of ['classic','plus']){
  await finish(mode,'first',[],['stage-clear','coast-complete','goal-c']);
  await finish(mode,'normal',['stage-clear'],['coast-complete','goal-c'],{full:true});
  await finish(mode,'hard',['stage-clear-hard','goal-c'],['coast-hard'],{hard:true});
  await finish(mode,'repeat',m.BADGES.map(b=>b.id),[]);
  await finish(mode,'fifth',['goal-a','goal-b','goal-d','goal-e'],
    ['stage-clear','clean-stage','coast-complete','clean-coast','coast-love','photo-finish',
     'goal-c','goal-all','all-goals'],{stack:true});
  for(let i=0;i<4;i++)await stage(mode,i);
}
writeFileSync(resolve(out,'badges.json'),JSON.stringify(report,null,2));
console.log('PASS',report.length,'finish and stage sequences, Classic and Plus');
