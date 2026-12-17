import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {PNG} from 'pngjs';

const out=resolve('output/web-demo-e/tests');mkdirSync(out,{recursive:true});
const modules=['core/fb','game/edition','game/routes','game/track','game/race','game/difficulty','game/coursemap','game/cars','game/badges','game/rules','game/arcade','platform/services'];
const contents=modules.map(p=>`export * from './src/${p}';`).join('\n');
for(const demo of [false,true])await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'cjs',define:{__DEMO__:String(demo)},outfile:resolve(out,demo?'demo.cjs':'full.cjs')});
globalThis.ImageData=class{constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4);}};
const require=createRequire(import.meta.url),demo=require(resolve(out,'demo.cjs')),full=require(resolve(out,'full.cjs'));
assert.equal(demo.DEMO,true);assert.equal(full.DEMO,false);
const expected=[0,1,2,3,4],locked=new demo.Track(),reference=new full.Track(expected);
const clocks=t=>({start:t.startTime,gates:t.segs.filter(s=>s.gate).map(s=>s.gate)});
assert.deepEqual(locked.path,expected);assert.deepEqual(clocks(locked),clocks(reference));
assert.equal(locked.goalSeg,reference.goalSeg);assert.deepEqual(locked.stages,reference.stages);
assert.ok(locked.segs.every(s=>expected.includes(s.theme)&&s.fork===-1&&s.fo===0));
assert.equal(locked.forks.length,0);
assert.equal(locked.segs.flatMap(s=>s.sprites).filter(s=>s.destinations||s.name==='fork_sign').length,0);
for(let i=0;i<locked.segs.length;i++)for(const key of ['curve','y1','y2','tunnel'])assert.equal(locked.segs[i][key],reference.segs[i][key],`road ${key} at ${i}`);
for(const path of [[0,5,8,9,10],[0,5,6,11,12],[],[999]]){
 const t=new demo.Track(path);assert.deepEqual(t.path,expected);
 for(let col=1;col<5;col++)for(const node of full.COLUMN_NODES[col])t.choose(col,node);
 for(let i=0;i<5;i++)t.step();assert.deepEqual(t.path,expected);assert.equal(t.forks.length,0);
}
assert.deepEqual(new demo.Track([0,5,8,9,10],true).path,expected,'recording mode cannot select an inland route');
const fullPaths=[];function visit(p){const next=full.NEXT[p.at(-1)];if(next.length)next.forEach(n=>visit([...p,n]));else fullPaths.push(p);}visit([0]);
assert.equal(fullPaths.length,16);
for(const p of fullPaths){const t=new full.Track(p);assert.deepEqual(t.path,p);assert.equal(t.forks.length,4);}
const map=new demo.CourseMap();
const layout = JSON.parse(readFileSync('assets/bg/course_map.json', 'utf8'));
const art = PNG.sync.read(readFileSync('assets/bg/course_map.png'));
const paintedMap = { w: art.width, h: art.height, data: new Uint32Array(art.data.buffer, art.data.byteOffset, art.width * art.height) };
const bank = { get: name => name === 'course_map' ? paintedMap : undefined };
map.load(layout);
const paintedFb = new demo.FB();
map.draw(paintedFb, bank, 0, [], 0, 0);
const scenery = 90 * art.width;
assert.ok(paintedFb.data.subarray(scenery, scenery + 24).every((pixel, x) => pixel === paintedMap.data[scenery + x]), 'the demo displays the painted map');
for (const [id, point] of Object.entries(layout.nodes)) {
  assert.equal(map.hit(...point), expected.includes(Number(id)) ? Number(id) : -1, 'selectable painted stage ' + id);
}
map.draw(paintedFb, bank, 0, expected, expected.length - 1, -1);
for (const n of expected) {
  const [x, y] = layout.nodes[n];
  assert.equal(paintedFb.data[y * paintedFb.w + x], demo.rgb(0xffb0a0), 'visited marker at painted stage ' + n);
}
for(let i=0;i<20;i++){map.move(1,0);assert.ok(expected.includes(map.sel));}
assert.equal(map.sel,4);
for(let i=0;i<20;i++){map.move(0,-1);assert.ok(expected.includes(map.sel));}
assert.equal(map.sel,0);
for(const n of expected){const [x,y]=map.node(n);assert.equal(map.hit(x,y),n);}

const goal = 'goal-e';
assert.deepEqual(demo.CARS.map(car => car.id), ['rosso', 'azure']);
assert.equal(demo.carUnlocked(demo.CARS[0], new Set()), true);
assert.equal(demo.carUnlocked(demo.CARS[1], new Set()), false);
assert.equal(demo.carUnlocked(demo.CARS[1], new Set([goal])), true);
assert.deepEqual(demo.BADGE_ROWS, [13, 13, 13, 1]);
assert.deepEqual(demo.BADGES.filter(b => b.tier === 'goal').map(b => b.id), [goal]);
assert.ok(demo.BADGES.every(b => !['every-road', 'all-goals', 'goal-all'].includes(b.base)));
assert.equal(full.CARS.length, 6);
assert.deepEqual(full.BADGE_ROWS, [15, 15, 15, 6]);
assert.equal(full.BADGES.length, 51);

// A demo on the same host cannot read or overwrite the full edition's records.
const storage=new Map([
 ['sunset-coast-run.local-bests',JSON.stringify({'run-normal-tour2':1000})],
 ['sunset-coast-run.arcade.tour2',JSON.stringify({normal:[{n:'FULL',s:999999,c:'red',d:1}]})],
 ['sunset-coast-run.name','FULL'],
 ['sunset-coast-run.local-badges',JSON.stringify({earned:['full-only'],counts:{}})],
 ['sunset-coast-run.demo-a.local-bests',JSON.stringify({'run-normal-tour2':1234})],
 ['sunset-coast-run.demo-a.name','OLD DEMO'],
]);
const originals=new Map(storage);
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))};
assert.equal(await demo.myBest('run-normal-tour2'),null);assert.equal(demo.arcadeTable('normal').length,0);assert.equal(demo.lastName(),'');
await demo.submitScore('run-normal-tour2',5000);await demo.submitScore('run-normal-tour2',6000);
assert.equal(await demo.myBest('run-normal-tour2'),5000,'lower run time stays best');
demo.arcadeInsert('normal',{n:'DEMO',s:1234,c:'red',d:2});demo.saveName('DEMO');
assert.equal(demo.arcadeTable('normal')[0].n,'DEMO');assert.equal(demo.lastName(),'DEMO');
assert.equal(demo.servicesOnline(),false);
for(const [key,value]of originals)assert.equal(storage.get(key),value,`full save preserved: ${key}`);
assert.ok([...storage.keys()].filter(k=>!originals.has(k)).every(k=>k.startsWith('sunset-coast-run.demo-e.')));
assert.equal(full.SAVE_PREFIX,'sunset-coast-run');

const runs=[];
for(const diff of demo.DIFFS){
 const r=new demo.Race(new demo.Track([0,1,2,3,4]),false,0,diff),gates=[];
 r.events.gate=g=>gates.push({kind:g.kind,stage:g.stage,remaining:+r.timer.toFixed(2)});
 for(let tick=0;tick<60*900&&r.state!=='goal'&&r.state!=='over';tick++)r.update(1/60,r.autopilot(1/60,.997));
 assert.equal(r.state,'goal',diff.id+' completes demo');assert.deepEqual(r.track.path,expected);
 assert.equal(demo.goalLetter(r.track.path.at(-1)),'E');
 runs.push({difficulty:diff.id,state:r.state,path:r.track.path,runTime:+r.runTime.toFixed(2),remaining:+r.timer.toFixed(2),gates});
}
const report={status:'PASS',edition:'demo-e',path:expected,goal:'E',branchCount:locked.forks.length,fullEditionRoutes:fullPaths.length,geometry:'curves, heights, tunnels and distance preserved',clocks:'identical to full route E',saves:'separate keys; existing Full and route-A demo records preserved',map:'only five demo stages selectable',runs};
writeFileSync(resolve(out,'demo-validation.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
