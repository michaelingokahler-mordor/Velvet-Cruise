// Run from the repository root with node tools/qa/check-redwood-pass.mjs.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadBanks, rendererModule} from './plus-render-support.mjs';

const output = resolve(process.argv[2] ?? 'output/redwood-pass/qa');
const game = await rendererModule(output);
const banks = loadBanks(game);
const routes = [];
function visit(path) {
  const next = game.NEXT[path.at(-1)];
  if (!next.length && path.includes(7)) routes.push(path);
  for (const node of next) visit([...path, node]);
}
visit([0]);
assert.equal(routes.length, 6, 'Three routes into Redwood Pass, each with two exits');

const failures = [], results = [];
const tree = p => p.name === 'redwood' || p.name === 'pine';
const scenery = p => !/^(?:gate|sign_|fork_|crowd|hwy_|lamp|gantry|barrier|pylon|portal|beach_rail)/.test(p.name);

function forest(track, stage) {
  let trees = 0, pairs = 0, treePairs = 0, grounded = 0;
  const cabins = [], bears = [];
  const segments = track.segs.slice(stage.startSeg, track.forks[stage.index].start);
  for (const s of segments) {
    const props = s.sprites.filter(scenery);
    for (const p of props) {
      // Same definition as the original art audit, regardless of lateral distance.
      if (p.x < 0 && props.some(q => q.x > 0 && q.name === p.name &&
          q.flip === p.flip && q.scale === p.scale)) {
        pairs++;
        if (tree(p)) treePairs++;
      }
      if (p.name === 'redwood_bear') {
        assert.equal(p.hit, 0, 'The hidden bear is scenery');
        assert.ok(Math.abs(p.x) > 1.65 && p.y === 0, 'Bear stays on the level forest floor');
        bears.push({s, p});
      }
      if (p.hit !== 0) continue;
      if (tree(p)) trees++;
      const g = p.x < 0 ? s.landscape.left : s.landscape.right;
      if (p.name === 'cabin_lit' && g.plot?.houseSegment === s.i) cabins.push({s, p});
      // Compare against the final mesh, including any flattened cabin terraces.
      const x = Math.abs(p.x) * game.ROAD_W;
      const k = g.points.findIndex(q => q.x >= x);
      assert.ok(k >= 0, 'Decoration beyond the Redwood terrain at segment ' + s.i);
      const a = g.points[k - 1], b = g.points[k];
      // The level verge in front of the first knot also carries ferns.
      const surface = k === 0 ? b.h : a.h + (b.h - a.h) * (x - a.x) / (b.x - a.x);
      const art = banks.classic.get(p.name);
      const height = art.h * p.scale * game.SPR_S / (art.density ?? 1);
      const depth = surface - p.y;
      if (depth < -1e-4 || depth > .32 * height + 1e-4)
        failures.push(track.path + ' ' + p.name + ' at ' + s.i + ' has ground depth ' + depth);
      grounded++;
    }
  }
  // 8d86df0: 533 mirrored pairs (265 tree pairs), 564 non-colliding trees.
  // Keep at least half the trees and cut each repetition count by three quarters.
  if (trees < 282 || pairs > 133 || treePairs > 66)
    failures.push(track.path + ' forest: ' + JSON.stringify({trees, pairs, treePairs}));
  if (cabins.length < 2) failures.push(track.path + ' missing forest cabin terrace');
  assert.equal(bears.length, 1, 'One bear per Redwood Pass');
  return {trees, pairs, treePairs, grounded, cabins, bear: bears[0]};
}

// On each approach inspect the actual destination arm only. Shared median
// objects and collision props from the previous stage have their own rules.
function planting(track, col) {
  const fork = track.forks[col], to = track.path[col + 1], side = fork.left === to ? -1 : 1;
  const plants = [];
  for (const s of track.segs.slice(fork.gate, fork.end)) {
    const land = s.forkLand;
    for (const p of s.sprites) {
      if (p.br !== side || p.hit !== 0) continue;
      const inside = p.x * side < 0;
      if (to === 7 && tree(p) && land.blend < .6)
        failures.push(track.path + ' forest starts before the verge has changed at ' + s.i);
      if (to === 13 && inside && land.inlet) {
        if (Math.abs(p.x) >= land.shore || tree(p) || p.name === 'lake_spruce' || p.name === 'birch')
          failures.push(track.path + ' lake inlet obstructed at ' + s.i);
      }
      plants.push(p.name);
    }
  }
  const present = to === 7 ? plants.includes('redwood') : to === 13 ? plants.includes('reeds') :
    plants.some(name => name.startsWith('night_pine'));
  if (!present) failures.push(track.path + ' missing destination vegetation on the arm to ' + to);
}

// Draw only the selected object in a unique colour. Measure coverage immediately
// after its blit and again after foreground terrain and the other sprites.
function visibility(track, mode) {
  const race = new game.Race(track), ctx = game.createRenderContext(mode);
  const painter = new game.Renderer(ctx, banks[mode]), fb = ctx.fb;
  const draw = painter.sprite.bind(painter), blit = fb.blit.bind(fb);
  const marker = game.rgb(0xfe00e8), unit = ctx.profile.scale;
  let target, tagging, projected, bounds;
  // Measure occlusion before the translucent final fog pass recolours the marker.
  painter.weather = () => {};
  function pixels() {
    let count = 0;
    for (let y = bounds.top; y < bounds.bottom; y++)
      for (let x = bounds.left; x < bounds.right; x++)
        if (fb.data[y * fb.w + x] === marker) count++;
    return count;
  }
  painter.sprite = (p, ...args) => {
    tagging = p === target;
    draw(p, ...args);
    tagging = false;
  };
  fb.blit = (spr, x, y, scale, opts) => {
    if (!tagging) return blit(spr, x, y, scale, opts);
    const half = spr.w * scale / 2;
    if (x - half < 0 || x + half > fb.w || y - spr.h * scale < 0 || y > fb.h)
      return blit(spr, x, y, scale, opts);
    blit(spr, x, y, scale, {...opts, solid: marker});
    bounds = {left: Math.floor(x - half), right: Math.ceil(x + half),
      top: Math.floor(y - spr.h * scale), bottom: Math.ceil(y)};
    projected = pixels();
  };
  return (stage, s, p) => {
    target = p;
    const sign = p.name === 'fork_sign';
    let run = 0, longest = 0, best = 0;
    for (let distance = 115; distance >= 15; distance -= 5) {
      race.warp(stage.index, s.i - stage.startSeg - distance);
      race.state = 'race';
      race.cars.length = 0;
      race.carsBySeg.clear();
      race.playerX = 0;
      projected = 0;
      painter.render(race);
      const visible = projected ? pixels() : 0;
      const area = visible / (unit * unit);
      // Ignore tiny silhouettes. Both destination panels should remain in view.
      const clear = area >= 100 && visible >= projected * (sign ? .85 : .4);
      if (clear) best = Math.max(best, area);
      run = clear ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    return {offset: s.i - stage.startSeg, longest, best};
  };
}

for (const path of routes) {
  const track = new game.Track(path);
  const stage = track.stages.find(s => s.node === 7);
  planting(track, stage.index - 1);
  planting(track, stage.index);
  const {cabins, bear, ...stats} = forest(track, stage);
  const views = {};
  for (const mode of ['classic', 'plus']) {
    const observe = visibility(track, mode);
    const glimpse = observe(stage, bear.s, bear.p);
    if (glimpse.longest < 2) failures.push(path + ' ' + mode + ' bear hidden from view');
    const lodges = cabins.map(({s, p}) => observe(stage, s, p));
    for (const view of lodges) if (view.longest < 3)
      failures.push(path + ' ' + mode + ' obscured forest cabin at +' + view.offset);
    const signs = [];
    for (const col of [stage.index - 1, stage.index]) {
      const approach = track.stages[col], fork = track.forks[col];
      const choices = [fork.left, fork.right];
      assert.deepEqual(choices, game.NEXT[approach.node]);
      const advance = track.segs.slice(approach.startSeg, fork.start)
        .find(s => s.sprites.some(p => p.destinations));
      const nose = track.segs[fork.nose - 2];
      for (const s of [advance, nose]) {
        const sign = s?.sprites.find(p => p.name === 'fork_sign');
        assert.ok(sign, 'Missing fork sign at ' + approach.node);
        if (s === advance) assert.deepEqual(sign.destinations, choices);
        const view = observe(approach, s, sign);
        signs.push({stage: approach.node, ...view});
        if (view.longest < 3)
          failures.push(path + ' ' + mode + ' obscured fork sign at ' + s.i);
      }
    }
    views[mode] = {lodges, signs, bear: glimpse};
  }
  results.push({path, ...stats, views});
}
const status = failures.length ? 'FAIL' : 'PASS';
writeFileSync(resolve(output, status === 'PASS' ? 'report.json' : 'failures.json'),
  JSON.stringify({status, results, failures}, null, 2) + '\n');
console.log(status + ' Redwood Pass, ' + results.length + ' paths, ' + failures.length + ' failures');
for (const message of failures) console.error(message);
if (failures.length) process.exitCode = 1;
