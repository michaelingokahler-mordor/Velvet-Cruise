import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { build } from 'esbuild';
import { loadConfigFromFile } from 'vite';

// Use the actual scene and edition flags, with no renderer, audio, or remote services.
const source = readFileSync('src/main.ts', 'utf8').split('async function boot():')[0];
async function loadGame(mode) {
  const { config } = await loadConfigFromFile({ command: 'build', mode }, resolve('vite.config.ts'));
  const outfile = resolve('output/race-lifecycle', mode + '.mjs');
  await build({
    stdin: {
      contents: source + `
        export { MainScene, Input, Race, Track, SAVE_PREFIX, STAGE_BEST_KEY, boardId };
        export { PLAYER_Z, SEG_LEN } from './game/config';
      `,
      resolveDir: resolve('src'), loader: 'ts',
    },
    define: { ...config.define, 'import.meta.env.PROD': 'false' },
    bundle: true, outfile, platform: 'node', format: 'esm',
    plugins: [{ name: 'headless-phaser', setup(api) {
      api.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'test' }));
      api.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export default { Scene: class {} };' }));
    } }],
  });
  return import(pathToFileURL(outfile));
}

globalThis.ImageData = class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
globalThis.document = { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
globalThis.location = { hash: '', search: '' };
Object.defineProperty(globalThis, 'navigator', { value: { webdriver: true }, configurable: true });

function setup({ MainScene, Input }) {
  const saved = new Map(), writes = [];
  globalThis.localStorage = {
    getItem: key => saved.get(key) ?? null,
    setItem(key, value) { saved.set(key, value); writes.push(key); },
  };
  globalThis.window = Object.assign(new EventTarget(), { DeviceOrientationEvent: {} });
  const canvas = new EventTarget();
  const scene = new MainScene();
  scene.input2 = new Input(canvas, (x, y) => ({ x, y }));
  scene.audio = new Proxy({}, { get: () => () => {} });
  scene.time = { delayedCall() {} };
  scene.requestSong = () => {};
  const touch = (pointerId, clientX, clientY) => canvas.dispatchEvent(Object.assign(
    new Event('pointerdown'), { pointerType: 'touch', pointerId, clientX, clientY }));
  return { scene, saved, writes, touch };
}

for (const mode of ['standalone', 'demo']) {
  const game = await loadGame(mode);
  const { Track, Race, SEG_LEN, PLAYER_Z, SAVE_PREFIX, STAGE_BEST_KEY, boardId } = game;
  for (const point of ['midSeg', 'endSeg']) {
    test(`${mode}: contact just beyond ${point} cannot award the gate twice`, () => {
      const track = new Track(), race = new Race(track);
      const line = track.stages[0][point] * SEG_LEN;
      Object.assign(race, { position: line - 100 - PLAYER_Z, state: 'race', speed: 18000,
        playerX: -.05, timer: 5, stageTime: 42, cars: [] });
      race.pickFork();
      if (race.fork && line >= race.fork.nose * SEG_LEN) {
        Object.assign(race, { forkSide: 1, viewSide: 1, viewLock: 1 });
      }
      const car = race.makeCar(line + 700);
      race.cars.push(Object.assign(car, { x: .25, targetX: .25, hw: .135, speed: 13000,
        base: 13000, br: race.forkSide || undefined }));
      const gates = [];
      let pushedBack = false;
      race.events.gate = gate => gates.push(gate);
      race.events.bump = () => { pushedBack = gates.length === 1 && race.playerZ < line; };
      for (let i = 0; i < 20; i++) race.update(1 / 60, { steer: i < 2 ? 1 : 0, throttle: 1, brake: 0 });
      assert.ok(pushedBack && race.playerZ > line, 'crossed, pushed back, crossed again');
      assert.equal(gates.length, 1);
      assert.ok(Math.abs(race.timer - (5 + race.bonusFor(gates[0]) - 20 / 60)) < 1e-6);
      assert.deepEqual(race.stageTimes, point === 'endSeg' ? [42] : []);
    });
  }

  test(`${mode}: save final score and splits before the celebration, once per run`, async () => {
    const { scene, saved, writes } = setup(game);
    const key = SAVE_PREFIX + '.local-bests';
    scene.startRace();
    const r = scene.race;
    Object.assign(r, { state: 'race', stage: 4, stageTimes: [70, 71, 72, 73],
      stageTime: 74, runTime: 360, timer: 10, score: 100000 });
    r.passGate(r.track.segs[r.track.goalSeg].gate);
    assert.equal(scene.mode, 'race', 'the goal sequence must still play');
    assert.equal(r.state, 'goal');
    const diff = r.diff.id;
    assert.ok(saved.has(key), 'records already persisted on crossing the line');
    assert.deepEqual(JSON.parse(saved.get(key)), {
      [boardId('score', diff)]: Math.round(r.score), [boardId('run', diff)]: 360000,
    });
    const splits = JSON.parse(saved.get(STAGE_BEST_KEY))[diff];
    assert.deepEqual(r.track.path.map(node => splits[node]), [70000, 71000, 72000, 73000, 74000]);
    const count = writes.length;
    const finishedScore = Math.round(r.score);
    assert.ok(finishedScore > 100000, 'includes finish bonuses');
    r.score = 0; // the results screen must use the score captured at the line
    scene.startEnding();
    scene.finishRun(true);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(scene.mode, 'map');
    assert.equal(writes.length, count);
    assert.equal(scene.result.score, finishedScore);
    assert.ok(scene.result.newBest.has(boardId('score', diff)));
    assert.ok(scene.result.newBest.has(boardId('run', diff)));
    assert.equal(scene.result.arcade, 0);
    scene.startRace();
    scene.race.score = finishedScore + 1000;
    scene.finishRun(false);
    assert.equal(JSON.parse(saved.get(key))[boardId('score', diff)], Math.round(finishedScore + 1000));
    assert.equal(JSON.parse(saved.get(key))[boardId('run', diff)], 360000);
  });

  test(`${mode}: quitting paused tilt driving and switching to buttons restores touch`, () => {
    const { scene, touch } = setup(game);
    const input = scene.input2;
    input.setPref('touch');
    input.setMobile({ scheme: 'tilt-full' });
    input.activateMotion();
    window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta: 0, gamma: -45 }));
    assert.equal(input.calibrateMotion(), true);
    scene.startRace();
    input.motionDriving = true;
    scene.paused = true;
    scene.openMobile('pause');
    input.setMobile({ scheme: 'buttons' });
    scene.mobileMenuOpen = false;
    scene.pauseMenu([{ x: 160, y: 107 }]);
    assert.equal(scene.mode, 'title');
    touch(1, 60, 150);
    scene.startRace();
    assert.equal(scene.paused, false);
    assert.equal(input.steer, 0, 'old touches discarded');
    touch(2, 288, 150);
    touch(3, 10, 150);
    touch(4, 240, 150);
    assert.deepEqual([input.throttle, input.steer, input.brake], [1, -1, 1]);
    assert.equal(input.consumeMobilePause(), false);
    input.setMobile({ scheme: 'tilt-full' });
    scene.startRace();
    assert.ok(scene.paused && scene.mobileMenuOpen, 'uncalibrated tilt still requires setup');
  });
}
