// node tools/qa/check-finale-audio.mjs [output directory] [archived scene.mjs]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadFinale} from './finale-support.mjs';

const output=resolve(process.argv[2]??'output/finale-audio');
const {m,createScene}=await loadFinale(output,process.argv[3]);
const track=new m.Track(),cases=[],failures=[];
const cues={trophy:2.5,voice:2.8,fanfare:3.6};

for(const mode of ['classic','plus']){
  // Reuse a single scene across finishes to exercise the per-run reset.
  const {sc}=createScene({mode,track});
  sc.runRecorded=true; // the goal already saved the score before the celebration
  function run(letter,action='full'){
    const steps=action==='full'?[1000/60]:[8,33,17,50,12];
    const exit=action==='early'?3.25:action==='late'?4.25:18;
    const events=[];
    let ms,frame=0,elapsed=0;
    for(const cue of Object.keys(cues)){
      sc.audio[cue]=()=>events.push({cue,frame,scene:sc.mode,time:sc.modeT,ms});
    }
    sc.input2.hit=key=>action==='early'&&key==='confirm'&&sc.mode==='ending'&&sc.modeT>=exit;
    sc.input2.takeTaps=()=>action==='late'&&sc.mode==='ending'&&sc.modeT>=exit?[{x:160,y:90}]:[];
    sc.startEnding(letter);
    assert.equal(sc.fin,m.FINALES[letter]);
    while(sc.mode==='ending'&&elapsed<19){
      ms=steps[frame++%steps.length];
      elapsed+=ms/1000;
      sc.update(0,ms);
    }
    assert.equal(sc.mode,'map');
    assert.ok(elapsed>=exit&&elapsed<=exit+ms/1000+1e-8);
    // Keep observing across the original fanfare time after an early skip.
    if(action!=='full')for(let i=0;i<60;i++)sc.update(0,1000/60);
    cases.push({mode,letter,action,elapsed,events});
    const expected=Object.keys(cues).filter(cue=>cues[cue]<exit);
    const order=events.map(e=>e.cue).join(',');
    const timely=events.every(({cue,scene,time,ms})=>
      scene==='ending'&&time>=cues[cue]-1e-8&&time<=cues[cue]+ms/1000+1e-8);
    if(order!==expected.join(',')||!timely){
      failures.push({mode,letter,action,expected,order,timely});
    }
  }
  for(const letter of 'ABCDE')run(letter);
  run('E','early');
  run('E','late');
}

writeFileSync(resolve(output,'audio.json'),JSON.stringify({cues,cases,failures},null,2));
assert.equal(failures.length,0,JSON.stringify(failures));
console.log('PASS finale audio cues in 10 full celebrations and 4 variable-step skips');
