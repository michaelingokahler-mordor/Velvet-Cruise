import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const outfile = resolve('output/fork-loading/game.mjs');
await build({
  stdin: {
    contents: "export * from './src/game/track'; export * from './src/game/routes'; export { Race } from './src/game/race';",
    loader: 'ts', resolveDir: process.cwd(),
  },
  bundle: true, platform: 'node', format: 'esm', outfile,
});
const { Track, Race, NEXT, COLS, COAST_PATH, GOAL_A_PATH } = await import(pathToFileURL(outfile));
const routes = [];
function visit(path) {
  const next = NEXT[path.at(-1)];
  if (next.length) for (const node of next) visit([...path, node]);
  else routes.push(path);
}
visit([0]);

// Inspect the build job instead of asserting machine-dependent millisecond limits.
// A clock that advances by a second per read forces the slowest possible schedule:
// one batch per update, at the lowest supported simulation rate (20 Hz).
const clock = globalThis.performance;
let now = 0;
const exits = new Set();
try {
  globalThis.performance = { now: () => now += 1000 };
  for (const path of routes) {
    const track = new Track(path[1] === GOAL_A_PATH[1] ? COAST_PATH : GOAL_A_PATH);
    for (let col = 1; col < COLS; col++) {
      const fork = track.forks[col - 1], start = track.stages[col - 1].startSeg;
      const prefix = track.segs[fork.nose], planned = track.path[col];
      const other = planned === fork.left ? fork.right : fork.left;
      // The join is inactive until its weather fade has cleared.
      track.prepare(fork, start + 230);
      assert.equal(track.job, undefined);
      for (let i = start + 300; i < fork.nose - 2400; i += 4.6) track.prepare(fork, i);
      assert.equal(track.stages.length, COLS);
      assert.equal(track.job, undefined);
      const live = track.segs, gate = live[fork.gate].gate, version = track.version;
      for (let i = fork.nose - 2400; i < fork.nose; i += 4.6) track.prepare(fork, i);
      assert.equal(track.job?.steps, null, 'alternate exit must be ready before reaching the median');
      const alternate = track.job.road;
      assert.equal(alternate.stages.length, col + 1, 'only one alternate stage may be built');
      assert.equal(alternate.path[col], other);
      assert.equal(track.version, version);
      assert.equal(track.segs === live, true);
      assert.equal(track.segs[fork.gate].gate, gate, 'speculation must not publish a time bonus');
      track.choose(col, path[col]);
      assert.equal(track.job, undefined, 'release unselected work');
      assert.equal(track.segs === (path[col] === planned ? live : alternate.segs), true, 'reuse the prepared road');
      assert.equal(track.segs[fork.nose] === prefix, true, 'reuse the live approach');
      assert.equal(track.version, version + Number(path[col] !== planned));
      exits.add(path[col - 1] + '-' + path[col]);
    }
    const reference = new Track(path);
    assert.deepEqual(track.path, path);
    assert.deepEqual(track.stages, reference.stages);
    assert.deepEqual(track.forks, reference.forks);
    assert.equal(track.goalSeg, reference.goalSeg);
    const gates = t => t.segs.filter(s => s.gate).map(s => [s.i, s.gate]);
    assert.deepEqual(gates(track), gates(reference));
  }
} finally {
  globalThis.performance = clock;
}
assert.equal(routes.length, 16);
assert.equal(exits.size, 20);

// An accelerated test, warp or late start can land in the middle of a job.
const t = new Track(), first = t.forks[0];
const race = new Race(t);
race.warp(0, first.nose - t.stages[0].startSeg - 1500);
race.state = 'race';
race.update(1 / 60, { throttle: 1, steer: 0, brake: 0 });
const partial = t.job;
assert.ok(partial?.steps, 'a driving update starts work without completing the stage');
t.choose(1, 999);
assert.equal(t.job === partial, true, 'reject an invalid choice without discarding useful work');
t.choose(1, first.left);
assert.equal(t.segs === partial.road.segs, true, 'finish an interrupted build in place');
assert.equal(t.stages.length, 2);
race.warp(COLS - 1);
assert.equal(race.stage, COLS - 1, 'a direct jump completes missing stages after a reroute');
t.choose(1, first.right);
for (let i = 0; i < COLS; i++) t.step();
assert.deepEqual(t.stages, new Track().stages, 'direct choices and synchronous inspection still work');
console.log('PASS fork preparation: 16 routes, 20 exits, slow frames, gate isolation and interrupted builds');
