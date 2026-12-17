// Run from the repository root with node tools/qa/check-starlight-summit.mjs.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadBanks, rendererModule} from './plus-render-support.mjs';

const output = resolve(process.argv[2] ?? 'output/starlight-summit/qa');
const game = await rendererModule(output);
const banks = loadBanks(game);
const routes = [];
function visit(path) {
  const node = path.at(-1);
  if (game.goalLetter(node) === 'D') routes.push(path);
  for (const next of game.NEXT[node]) visit([...path, next]);
}
visit([0]);
assert.equal(routes.length, 4, 'Check all four approaches to D');

const pine = p => p.name.startsWith('night_pine');
function roadside(segments) {
  let trees = 0, pairs = 0;
  const sharedBases = [];
  for (const s of segments) {
    const pines = s.sprites.filter(pine);
    for (const lamp of s.sprites.filter(p => p.name === 'lamp_lit')) {
      if (pines.some(p => Math.abs(p.x - lamp.x) < 1e-6 && Math.abs(p.y - lamp.y) < 1e-6))
        sharedBases.push(s.i);
    }
    const decor = pines.filter(p => p.hit === 0);
    trees += decor.length;
    for (const p of decor) {
      if (p.x < 0 && decor.some(q => q.x > 0 && q.name === p.name &&
          q.flip === p.flip && q.scale === p.scale)) pairs++;
    }
  }
  return {trees, pairs, sharedBases};
}

// Count pixels with a visible colour difference. This excludes faint shadows
// and the large, unrelated observatory painted into the distant backdrop.
function footprint(a, b, scale) {
  let pixels = 0, x0 = a.w, x1 = -1, y0 = a.h, y1 = -1;
  for (let i = 0; i < a.data.length; i++) {
    const u = a.data[i], v = b.data[i];
    if (u === v || Math.max(Math.abs((u & 255) - (v & 255)),
      Math.abs((u >> 8 & 255) - (v >> 8 & 255)), Math.abs((u >> 16 & 255) - (v >> 16 & 255))) < 16) continue;
    const x = i % a.w, y = Math.floor(i / a.w);
    pixels++;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return {pixels: pixels / (scale * scale), width: pixels ? (x1 - x0 + 1) / scale : 0,
    height: pixels ? (y1 - y0 + 1) / scale : 0};
}

function approach(track, stage, site, mode) {
  assert.ok(banks[mode].has('observatory_lit'), mode + ' observatory art missing');
  const race = new game.Race(track);
  const contexts = [game.createRenderContext(mode), game.createRenderContext(mode)];
  const painters = contexts.map(c => new game.Renderer(c, banks[mode]));
  const original = site.sprites;
  const withoutDome = original.filter(p => p.name !== 'observatory_lit');
  let run = 0, longest = 0, best = {pixels: 0}, visibleBeforeTwoSeconds = false;
  // Sample a moving approach, not one exact camera coordinate. Only the
  // roadside building is removed in the comparison. Keep the sky and terrain.
  for (let distance = 140; distance >= 15; distance -= 5) {
    race.warp(stage.index, site.i - stage.startSeg - distance);
    race.state = 'race';
    race.playerX = 0;
    race.cars.length = 0;
    race.carsBySeg.clear();
    painters[0].render(race);
    try {
      site.sprites = withoutDome;
      painters[1].render(race);
    } finally {
      site.sprites = original;
    }
    const f = footprint(contexts[0].fb, contexts[1].fb, contexts[0].profile.scale);
    if (f.pixels > best.pixels) best = {...f, cameraBeforeGoal: track.goalSeg - site.i + distance};
    const visible = f.pixels >= 100 && f.width >= 10 && f.height >= 10;
    if (visible && track.goalSeg - site.i + distance - game.PLAYER_Z / game.SEG_LEN >= 2 * game.MAX_SPEED / game.SEG_LEN)
      visibleBeforeTwoSeconds = true;
    run = visible ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return {best, longest, visibleBeforeTwoSeconds};
}

// Revisit the two banks and the three exposed cliff edges in the D replay.
// The signed stage offset selects the side, the distance is measured from the car.
const rockViews = [[-2639, 27], [-4737, 81.8], [-4805, 32.8], [-4813, 62.5], [-4827, 47.5],
  [5291, 25.8], [-5367, 21.25], [5467, 29.6]];

function checkRockFeet(track, stage, mode) {
  const race = new game.Race(track), ctx = game.createRenderContext(mode);
  const painter = new game.Renderer(ctx, banks[mode]), fb = ctx.fb;
  const draw = painter.sprite.bind(painter), blit = fb.blit.bind(fb);
  const sky = game.rgb(0x00ff00), stone = game.rgb(0xff00ff);
  // Contact shadows can darken the marker behind the lower edge.
  const isSky = c => ((c >> 8) & 255) > 94 && ((c >> 8) & 255) > 2 * Math.max(c & 255, (c >> 16) & 255);
  // Tag the backdrop and one boulder, keeping every foreground occluder.
  let target, tagging = false, left, right;
  painter.background = surface => surface.clear(sky);
  painter.sprite = (inst, ...args) => {
    tagging = inst === target;
    draw(inst, ...args);
    tagging = false;
  };
  fb.blit = (spr, x, y, scale, opts) => {
    if (!tagging) return blit(spr, x, y, scale, opts);
    left = Math.max(0, Math.round(x - .4 * spr.w * scale));
    right = Math.min(fb.w, Math.round(x + .4 * spr.w * scale));
    blit(spr, x, y, scale, {...opts, solid: stone});
  };
  const views = [];
  for (const [site, distance] of rockViews) {
    const offset = Math.abs(site), s = track.segs[stage.startSeg + offset];
    target = s.sprites.find(p => p.hit === 0 && p.x * site > 0 && p.name.startsWith('summit_rock_'));
    assert.ok(target, 'Missing summit rock at ' + site);
    let visible = 0, widest = 0;
    const unit = fb.w / 640;
    for (const shift of [-3, -1.5, 0, 1.5, 3]) {
      race.warp(stage.index, offset - distance - game.PLAYER_Z / game.SEG_LEN + shift);
      race.state = 'race';
      race.playerX = -.75;
      race.cars.length = 0;
      race.carsBySeg.clear();
      left = right = 0;
      painter.render(race);
      let run = 0;
      for (let x = left; x < right; x++) {
        let y = fb.h - 1;
        while (y >= 0 && fb.data[y * fb.w + x] !== stone) y--;
        if (y >= 0) visible++;
        const air = y >= 0 && isSky(fb.data[(y + 1) * fb.w + x]) &&
          (unit < 1 || isSky(fb.data[(y + 2) * fb.w + x]));
        run = air ? run + 1 : 0;
        widest = Math.max(widest, run);
      }
    }
    views.push({site, visible, widest});
    if (!visible || widest >= 10 * unit)
      failures.push(track.path + ' ' + mode + ' rock ' + site + ': ' + visible + ' visible columns, gap ' + widest + ' px');
  }
  return views;
}

const results = [], failures = [];
for (const path of routes) {
  const track = new game.Track(path);
  const stage = track.stages.at(-1);
  const gate = track.segs.find(s => s.gate?.kind === 'goal');
  assert.equal(gate?.i, track.goalSeg, 'Use the actual finish, not the end of the victory rollout');
  assert.equal(stage.node, path.at(-1));
  const segments = track.segs.slice(stage.startSeg, gate.i);
  const stats = roadside(segments);
  // 275b803 had 253 paired placements among 550 passable pines on every
  // approach. Require at least a halving, without clearing the forest.
  if (stats.trees < 275 || stats.pairs > 126 || stats.pairs * 4 > stats.trees)
    failures.push(path + ' repeated pine pairs: ' + stats.pairs + ' among ' + stats.trees + ' trees');
  if (stats.sharedBases.length)
    failures.push(path + ' pine and lamp share a base at ' + stats.sharedBases.join(', '));

  const sites = segments.filter(s => s.sprites.some(p => p.name === 'observatory_lit'));
  // The earlier roadside dome does not count. The last approach is the final
  // tenth of the stage, with a clear lead of at least a third of a second.
  const site = sites.findLast(s => gate.i - s.i <= segments.length / 10 &&
    gate.i - s.i >= game.MAX_SPEED / game.SEG_LEN / 3);
  const views = {};
  if (!site) {
    failures.push(path + ' no roadside observatory on the approach before the finish');
  } else {
    for (const mode of ['classic', 'plus']) {
      views[mode] = approach(track, stage, site, mode);
      if (views[mode].longest < 3 || !views[mode].visibleBeforeTwoSeconds)
        failures.push(path + ' ' + mode + ' observatory too small or obscured on approach');
    }
  }
  const rocks = {classic: checkRockFeet(track, stage, 'classic'), plus: checkRockFeet(track, stage, 'plus')};
  results.push({path, goal: gate.i, ...stats, observatoriesBeforeGoal: sites.map(s => gate.i - s.i), views, rocks});
}
const status = failures.length ? 'FAIL' : 'PASS';
writeFileSync(resolve(output, status === 'PASS' ? 'report.json' : 'failures.json'),
  JSON.stringify({status, results, failures}, null, 2) + '\n');
console.log(status + ' Starlight Summit, ' + results.length + ' paths, ' + failures.length + ' failures');
for (const message of failures) console.error(message);
if (failures.length) process.exitCode = 1;
