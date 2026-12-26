// Verify the actual city layout, collision response and opaque pixels at contact.
import assert from 'node:assert/strict';
import {assertContact} from './roadside-assertions.mjs';
import {resolve} from 'node:path';
import {rendererModule, loadBanks} from './plus-render-support.mjs';

const m = await rendererModule(resolve(process.argv[2] ?? 'output/neon-city/contacts'));
const track = new m.Track(m.GOAL_A_PATH), start = track.stages[4].startSeg;
const banks = loadBanks(m), dt = 1/60;
const obstacles = track.segs.slice(start, track.goalSeg).flatMap(s =>
  s.sprites.filter(p => p.hit > 0).map(p => ({s, p, side:Math.sign(p.x)})));

// Sample rows through the base, nozzle or cart body. The shelter is solid
// across the entire slab. Do not count the palm leaves or the hanging signs.
const rows = {bus_stop_lit:0, food_cart_lit:8, city_lamp_lit:0, neon_palm_lit:0,
  sign_left:0, sign_right:0, hydrant:7, neon_billboard_lit:0, signal_lit:0, crowd:0};
function checkAtlas(bank) {
  for (const {p} of obstacles) {
    if (p.name === 'portal') {
      assert.ok(Math.abs(Math.abs(p.x)-p.hit-m.TUN_W)<1e-8);
      continue;
    }
    const sp = bank.get(p.name), d = sp.density ?? 1;
    assert.ok(p.name in rows, 'missing footprint test for '+p.name);
    const end = (sp.h - rows[p.name]*d)*sp.w;
    const row = sp.data.subarray(end-sp.w, end);
    const half = Math.min(row.findLastIndex(c => c>>>24)+1-sp.w/2, sp.w/2-row.findIndex(c => c>>>24));
    const ratio = p.scale*(m.lampPose(p.name,p.x)?.size ?? 1)*m.SPR_S/m.ROAD_W;
    assert.ok(Math.abs(p.hit-half/d*ratio)<1e-7, 'misaligned base of '+p.name);
  }
}

function drive(z,x,speed) {
  const race = new m.Race(track);
  race.warp(4,z);
  race.state = 'race';
  race.cars.length = 0;
  race.carsBySeg.clear();
  race.playerX = x;
  race.speed = speed*m.MAX_SPEED;
  return race;
}

// The audit used camera segments. Repeat each excursion on the new road,
// then put the original object back at its old position with the new width.
function excursion(from,to,side) {
  const race = drive(from,.75*side,.62);
  for (let k=0; k<60 && race.playerSeg.i<=start+to; k++) {
    race.update(dt,{steer:.6*side, throttle:1, brake:0});
    assert.equal(race.crashT,0,'unexpected collision before +'+to);
  }
  assert.ok(race.playerSeg.i>start+to);
}
for (const [from,to,name,x] of [
  [430,467,'food_cart_lit',1.9662899754894896],
  [479,505,'bus_stop_lit',-2.211878516562283],
]) {
  const side=Math.sign(x), s=track.segs[start+to], props=s.sprites;
  const sample=obstacles.find(o => o.p.name===name && o.side===side);
  assert.ok(sample);
  excursion(from,to,side);
  s.sprites=[...props,{...sample.p,x}];
  try { excursion(from,to,side); } finally { s.sprites=props; }
}

// Use the very same blits as the game. Compare the body and object masks
// before occlusion, without the car's shadow, particles or light pools.
function overlap(mode, race, target) {
  const ctx = m.createRenderContext(mode), fb = ctx.fb;
  const view = new m.Renderer(ctx,banks[mode]);
  const body = new m.FB(fb.w,fb.h), prop = new m.FB(fb.w,fb.h);
  const blit = fb.blit.bind(fb), sprite = view.sprite.bind(view), player = race.drawPlayer.bind(race);
  let mask;
  fb.blit = (...args) => { blit(...args); mask?.blit(...args); };
  view.sprite = (p,...args) => { if(p===target) mask=prop; sprite(p,...args); mask=null; };
  race.drawPlayer = (...args) => { mask=body; player(...args); mask=null; };
  view.render(race);
  let pixels=0;
  for (let i=0; i<body.data.length; i++) if (prop.data[i]>>>24 && body.data[i]>>>24) pixels++;
  return pixels;
}

function approach(mode, {s,p,side}, speed) {
  const x = p.x-side*(p.hit+.04), z = s.i-start-m.PLAYER_Z/m.SEG_LEN-3.4;
  const race = drive(z,x,speed), control = drive(z,x,speed);
  const input = {steer:0, throttle:1, brake:0};
  for (let k=0; k<16; k++) {
    race.update(dt,input);
    const hit = p.hit;
    p.hit = 0;
    try { control.update(dt,input); } finally { p.hit = hit; }
    assert.ok(control.speed>0 && !control.crashT);
    if (!race.crashT && race.speed>0 && !race.breakables.has(p)) continue;
    const distance = s.i-race.playerZ/m.SEG_LEN;
    assert.ok(distance>=0 && distance<=2,'incorrect contact distance '+distance);
    assertContact(m,race,p,true,speed,p.name+' approach');
    const pixels = overlap(mode,control,p);
    assert.ok(pixels>0,mode+' '+p.name+' at +'+(s.i-start)+' missed the car');
    return pixels;
  }
  assert.fail('no reaction to '+p.name+' at +'+(s.i-start));
}

// One real approach on each side per type, plus every portal jamb.
const sites = [];
for (const side of [-1,1]) {
  for (const name of ['bus_stop_lit','food_cart_lit','hydrant','city_lamp_lit',
    'neon_palm_lit','neon_billboard_lit','crowd',side===1?'sign_left':'sign_right']) {
    const site = obstacles.find(o => o.p.name===name && o.side===side);
    assert.ok(site, 'no '+name+' on side '+side);
    sites.push(site);
  }
}
const portals = obstacles.filter(o => o.p.name==='portal');
assert.equal(portals.length,6);
for (const {s,p,side} of [...sites,...portals]) {
  const touch = p.x-side*(p.hit+.145*.8), z = s.i-start-m.PLAYER_Z/m.SEG_LEN;
  for (const dx of [-.01,0,.01]) {
    const race=drive(z-1,touch+side*dx,.62);
    race.collide(dt,.62);
    assertContact(m,race,p,dx>0,.62,p.name+' boundary at +'+(s.i-start));
  }
  for (const distance of [2.01,2,1.99]) {
    const race=drive(z-distance,touch+side*.01,.62);
    race.collide(dt,.62);
    assertContact(m,race,p,distance<=2,.62,p.name+' approach at +'+(s.i-start));
  }
  // A 50 ms update can carry the car past the entire obstacle.
  const race = drive(z-2.5,touch+side*.1,.99);
  race.update(.05,{steer:0, throttle:1, brake:0});
  assert.ok(race.playerZ>s.i*m.SEG_LEN,'missed sweep at +'+(s.i-start));
  assertContact(m,race,p,true,.99,p.name+' sweep');
  // Moving across an obstacle's lateral line only *after* passing it is safe.
  const clear = drive(z+1,touch+side*.01,.99);
  clear.collide(.05,.99,touch-side*.1,s.i-3);
  assertContact(m,clear,p,false,.99,p.name+' late contact');
}
for (const mode of ['classic','plus']) {
  checkAtlas(banks[mode]);
  // At the leading edge of contact the silhouettes should already meet,
  // even when the driver's steering pose shifts the car away from a post.
  for (const {s,p,side} of obstacles) {
    if (p.name==='portal') continue;
    const race=drive(s.i-start-m.PLAYER_Z/m.SEG_LEN-1.99,p.x-side*(p.hit+.145*.8-.001),.62);
    race.steer=-side;
    assert.ok(overlap(mode,race,p)>0,mode+' gap at +'+(s.i-start)+' '+p.name);
  }
  const overlaps = sites.flatMap(o => [.12,.62].map(speed => approach(mode,o,speed)));
  console.log(mode, obstacles.length,'roadside footprints,',overlaps.length,
    'contacts at low and high speed, minimum shared pixels',Math.min(...overlaps));
}
