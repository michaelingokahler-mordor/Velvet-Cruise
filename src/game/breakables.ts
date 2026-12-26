import type { Seg, SprInst } from './track';
import { ROAD_W, SPR_S } from './config';
import { forestExitArt } from './redwood-art';
import { alpineArt } from './snowcap';
import { vineyardObject } from './vineyard';
import { highwayPlant } from './thunder';

// Fractions of the speed at the instant of contact. The shoulder itself
// still slows the car independently of the object.
export const losses = {
  umbrella_a: .08, umbrella_b: .08, surfboards: .12, cactus: .10,
  sign_left: .10, sign_right: .10, ice_sign: .10, skull_post: .08,
  snowman: .05, snow_marker: .03, bush: .03, tumbleweed: 0,
  beach_rail: .25, hitch_rail: .20, saguaro: .20, haybale: .20, barrels: .25,
};
export type Breakable = keyof typeof losses;
export type Release = 'bend' | 'brake' | 'roof' | 'crash';
export interface Strike {
  kind: Breakable;
  side: number;
  age: number;
  x: number;
  speed: number;
  caught: boolean;
  closed: boolean;
}

const shrubs = /^(bush_[a-f]|desert_bush)$/;

// Small plants have no solid footprint in the track generator. Keep that
// distinction for scenery placement, give only ground-level plants a brush zone.
export function brushWidth(p: SprInst): number {
  if (p.y !== 0 || p.destinations) return 0;
  const half = p.name === 'tumbleweed' ? 9 : shrubs.test(p.name) ? 14 : 0;
  return half * p.scale * SPR_S / ROAD_W;
}

export function breakable(p: SprInst, s: Seg): Breakable | undefined {
  let art = s.forkLand ? forestExitArt(p, s) : p.name;
  if (art === p.name && (s.theme === 11 || s.forkLand?.left.snow !== undefined || s.forkLand?.right.snow !== undefined))
    art = alpineArt(p, s);
  if (art === p.name && s.theme === 6) {
    const field = (p.x > 0 ? s.landscape?.right : s.landscape?.left)?.vineyard;
    if (field) art = vineyardObject(p, field.z);
  }
  if (s.highway && art === 'bush_a' && !p.hit && s.fork < 0)
    art = highwayPlant(s.highway.z, p.x > 0);
  if (shrubs.test(art)) return 'bush';
  return Object.hasOwn(losses, art) ? art as Breakable : undefined;
}

const canRide = new Set<Breakable>([
  'umbrella_a','umbrella_b','surfboards','cactus','sign_left','sign_right',
  'ice_sign','snowman','skull_post','haybale',
]);

export const LAND_TIME = .56;
export const FLY_TIME = .85;
const SWAY_TIME = .42;

/** All broken objects and flying parts belong to a run, never to the shared track. */
export class Breakables {
  private readonly gone = new WeakSet<SprInst>();
  readonly bursts: Strike[] = [];
  cargo?: Strike;
  departing?: { strike: Strike; age: number; direction: number; reason: Release };
  hits = 0;
  last?: Strike;
  sway = 0;
  private kick = 0;
  private swayT = 0;
  lean = 0;
  flutter = 0;

  has(p: SprInst): boolean { return this.gone.has(p); }

  hit(p: SprInst, kind: Breakable, dx: number, speed: number, closed: boolean): Strike {
    this.gone.add(p);
    const side = Math.sign(dx) || Math.sign(p.x) || 1;
    // The gag is cosmetic. Its draw never advances the driver's traffic RNG.
    const caught = !closed && !this.cargo && canRide.has(kind) && Math.random() < .25;
    const strike = {kind, age: 0, speed, closed, caught, side, x: Math.max(-42, Math.min(42, dx * 200))};
    this.hits++;
    this.last = strike;
    this.bursts.push(strike);
    if (caught) this.cargo = strike;
    if (losses[kind] >= .2) {
      this.swayT = SWAY_TIME;
      this.kick = -side * Math.min(.56, speed * 1.15);
    }
    return strike;
  }

  eject(reason: Release, direction: number): void {
    if (!this.cargo) return;
    this.departing = {strike: this.cargo, age: 0, direction, reason};
    this.cargo = undefined;
  }

  update(dt: number, curve: number, speed: number, brake: number, closed: boolean): Release | undefined {
    this.swayT = Math.max(0, this.swayT - dt);
    this.sway = this.swayT ? -this.kick * Math.sin(this.swayT / SWAY_TIME * 2 * Math.PI) : 0;
    if (!this.bursts.length && !this.cargo && !this.departing) return;
    this.lean += (Math.max(-1, Math.min(1, -curve * speed * speed)) - this.lean) * Math.min(1, dt * 7);
    this.flutter += dt * (7 + 12 * speed);
    if (this.departing && (this.departing.age += dt) >= FLY_TIME) this.departing = undefined;
    const cargo = this.cargo;
    if (cargo) cargo.age += dt;
    for (let i = this.bursts.length - 1; i >= 0; --i) {
      const burst = this.bursts[i];
      if (burst !== cargo) burst.age += dt;
      if (burst.age >= FLY_TIME) this.bursts.splice(i, 1);
    }
    if (!cargo) return;
    if (closed) this.eject('roof', cargo.side);
    else if (cargo.age > LAND_TIME && brake >= .85 && speed > .13) this.eject('brake', cargo.side);
    else if (cargo.age > LAND_TIME + .8 && Math.abs(curve) > .85 && speed > .22)
      this.eject('bend', -Math.sign(curve));
    else return;
    return this.departing?.reason;
  }
}
