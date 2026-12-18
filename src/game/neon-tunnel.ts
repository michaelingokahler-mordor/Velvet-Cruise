import { rgb, mix, type Col, type FB } from '../core/fb';
import { ROAD_W } from './config';
import { TUN_W, TUN_H, PORTAL_H, PORTAL_W, type Seg } from './track';

// Each passage carries one light colour from its entrance through the bore.
const colours = {
  1: { light: rgb(0x5eeaff), core: rgb(0xd0ffff), halo: rgb(0x216981), tile: rgb(0x344564), glass: rgb(0x243550) },
  2: { light: rgb(0xff53af), core: rgb(0xffb3da), halo: rgb(0x8e316d), tile: rgb(0x513959), glass: rgb(0x3e2347) },
  3: { light: rgb(0xffb64a), core: rgb(0xffe6a1), halo: rgb(0x935438), tile: rgb(0x4e3b50), glass: rgb(0x392946) },
};
const ink = rgb(0x100f27), night = rgb(0x201c39), edge = rgb(0x63577d);
const amber = rgb(0xffba60), pearl = rgb(0xffecc5);
const radius = TUN_W * ROAD_W;

/** Project the façade at the front plane of the first tunnel segment.
 * The ornament is laid out in 100-unit modules above the lintel. The actual
 * opening edges are shared with the tunnel walls, including pixel rounding. */
export function drawNeonPortal(fb: FB, s: Seg, n: Seg, horizon: number, camX: number,
                               camY: number, fogT: number, haze: Col): void {
  const S = s.S2;
  if (S <= 0) return;
  const x = fb.w / 2 + (s.cx2 + s.oC2 - camX) * S;
  const y = horizon + (camY - s.y2 - TUN_H) * S;
  const u = S * 100, a = radius / 100, w = PORTAL_W * ROAD_W / 100;
  const h = (PORTAL_H - TUN_H) / 100, floor = -TUN_H / 100;
  if (x + w*u < 0 || x - w*u > fb.w || y - h*u > fb.h || y - floor*u < 0) return;
  const id = n.neonTunnel ?? 1, p = colours[id];
  const fog = (c: Col) => mix(c, haze, fogT);
  const shadow = fog(ink), body = fog(night), rim = fog(edge);
  const glass = fog(p.glass), tile = fog(p.tile), glow = fog(p.halo);
  const light = fog(p.light), core = fog(p.core), gold = fog(amber), bulb = fog(pearl);
  const X = (v: number) => x + u*v, Y = (v: number) => y - u*v;
  const snap = (v: number) => Math.ceil(v - .5);
  function rect(l: number, b: number, r: number, t: number, c: Col) {
    const x0 = snap(X(l)), y0 = snap(Y(t)), x1 = snap(X(r)), y1 = snap(Y(b));
    if (x1 > x0 && y1 > y0) fb.rect(x0, y0, x1 - x0, y1 - y0, c);
  }
  function pair(l: number, b: number, r: number, t: number, c: Col) {
    rect(l,b,r,t,c);
    rect(-r,b,-l,t,c);
  }
  function strip(half: number, b: number, t: number, c: Col) {
    rect(-half,b,half,t,c);
  }
  function wings(c: Col, ...points: number[]) {
    for (const dir of [-1,1]) {
      const xy = [];
      for (let i=0; i<points.length; i+=2) xy.push(X(points[i]*dir),Y(points[i+1]));
      fb.poly(xy,c);
    }
  }
  function disc(cy: number, r: number, c: Col, half = false) {
    const r0 = Math.max(0,snap(Y(cy+r))), r1 = Math.min(fb.h,snap(Y(half ? cy : cy-r)));
    for (let j=r0; j<r1; j++) {
      const dy = (j+.5-Y(cy))/u;
      const dx = Math.sqrt(Math.max(0,r*r-dy*dy));
      fb.hline(j,snap(X(-dx)),snap(X(dx)),c);
    }
  }

  // The wings reach behind the adjoining city blocks. Keep the brightest
  // material next to the opening, with quieter bays at the periphery.
  const roof = id===1 ? 26 : id===2 ? 31 : 22;
  pair(a,floor,w,0,body);
  strip(w,0,roof,body);
  strip(w,roof-2,roof,rim);
  for (let i=72; i<w-18; i+=26) {
    pair(i,floor+3,i+23,roof-5,glass);
    pair(i,floor+3,i+2,roof-5,tile);
    pair(i+4,floor+6,i+20,-6,shadow);
    pair(i+5,-4,i+19,-2,glow);
  }

  if (id===1) {
    // Elevated transit hall. A continuous ribbon of tinted windows follows
    // the canopy up to a roundel with an off-axis orbit.
    strip(114,12,39,shadow);
    strip(111,35,38,rim);
    strip(110,16,32,glass);
    for (let i=16; i<105; i+=15) {
      pair(i,16,i+2,32,body);
      wings(tile,i+2,16, i+7,16, i+13,32, i+8,32);
    }
    pair(43,27,73,29,glow);
    pair(80,27,105,29,glow);
    pair(48,floor,72,43,shadow);
    pair(51,floor,69,41,tile);
    pair(54,floor,65,41,glass);
    pair(54,-29,57,38,glow);
    pair(55,-26,56,36,light);
    pair(48,39,72,42,rim);
    wings(shadow,0,3, 92,3, 119,20, 0,20);
    wings(glow,0,7, 91,7, 108,17, 0,17);
    wings(glass,0,9, 91,9, 105,17, 0,17);
    wings(light,0,14, 93,14, 98,17, 0,17);
    pair(24,7,55,9,core);
    disc(22,22,shadow);
    disc(22,20,glow);
    disc(22,18,body);
    // The top half of the orbit passes behind the planet.
    function orbit(front: boolean) {
      const xy = [];
      for (let i=0; i<=12; i++) {
        const dx = Math.cos(i*Math.PI/12), dy = Math.sin(i*Math.PI/12)*(front ? -1 : 1);
        const ox = 26*dx, oy = 22+8*dx+8*dy;
        const ix = 22*dx, iy = 22+7*dx+5*dy;
        if (i) fb.poly([xy[0],xy[1],X(ox),Y(oy),X(ix),Y(iy),xy[2],xy[3]],front ? core : light);
        xy[0]=X(ox); xy[1]=Y(oy); xy[2]=X(ix); xy[3]=Y(iy);
      }
    }
    orbit(false);
    disc(22,14,body);
    disc(22,12,glow);
    disc(24,10,light);
    orbit(true);
  } else if (id===2) {
    // Theatre marquee with a five-point star. The bulbs merge into a warm
    // line in the distance so they do not sparkle as the camera moves.
    strip(71,12,36,shadow);
    strip(54,22,40,glass);
    strip(36,28,45,body);
    for(let i=0; i<3; i++){
      const dx = 63-17*i;
      pair(dx,22,dx+5,34+4*i,glow);
      pair(dx+1,22,dx+3,33+4*i,light);
    }
    pair(50,floor,69,16,shadow);
    pair(52,floor,66,12,glow);
    pair(54,floor,65,12,glass);
    pair(58,-29,61,6,light);
    strip(95,5,27,shadow);
    strip(92,8,24,glow);
    strip(90,11,21,glass);
    strip(92,22,25,light);
    strip(92,8,10,light);
    const bulbs = mix(glow,bulb,Math.max(0,Math.min(1,(u-.32)*1.7)));
    pair(19,15,88,17,mix(glow,gold,.4));
    if (u>.32) for(let j=25;j<88;j+=7) pair(j,14,j+4,18,bulbs);
    // The approach curves under the passenger meter. Seat the medallion
    // lower on the lintel so that the star clears it on the racing line.
    const starY=21;
    disc(starY,20,shadow);
    disc(starY,19,light);
    disc(starY,17,glow);
    disc(starY,16,glass);
    for (const [size,c] of [[16,gold],[11,bulb]] as const) {
      // Paint the concave silhouette as five convex kites.
      for (let k=0;k<5;k++) {
        const ang = Math.PI*.4*k;
        const xy = [x,Y(starY)];
        for(let j=-1;j<=1;j++){
          const r = j ? size*.46 : size, t = ang + j*Math.PI*.2;
          xy.push(X(r*Math.sin(t)),Y(starY+r*Math.cos(t)));
        }
        fb.poly(xy,c);
      }
    }
  } else {
    // A stepped Art Deco crown and fan-shaped sunrise.
    for(let i=0;i<4;i++){
      const dx = 88-i*21, top = h-12*(3-i);
      strip(dx,14,top,shadow);
      strip(dx-2,16,top-3,glass);
      strip(dx-3,top-5,top-3,glow);
      pair(dx-7,18,dx-5,top-4,light);
    }
    for(let i=0;i<3;i++){
      const dx = 51+7*i, top=42-8*i;
      pair(dx,floor,dx+7,top,shadow);
      pair(dx+2,floor+2,dx+6,top-1,glow);
      pair(dx+3,-28,dx+5,top-2,core);
    }
    for(let i=-5;i<=5;i++){
      const ang = i*Math.PI/12, dist = 51-Math.abs(i)*3;
      fb.poly([x,Y(8), X(dist*Math.sin(ang-.06)),Y(8+dist*Math.cos(ang-.06)),
        X(dist*Math.sin(ang+.06)),Y(8+dist*Math.cos(ang+.06))],i%2 ? glow : light);
    }
    disc(8,24,shadow,true);
    disc(8,22,light,true);
    disc(8,19,glow,true);
    disc(8,17,core,true);
    strip(51,5,9,shadow);
    for(let i=0;i<3;i++) pair(26,9+i*4,74+i*6,11+i*4,light);
  }
  // Tight reveal around the road. No ornament intrudes into the driveable
  // rectangle, even at grazing angles and subpixel scales.
  pair(a,floor,a+5,6,shadow);
  strip(a,0,6,shadow);
  pair(a+1,floor,a+4,4,glow);
  strip(a+1,1,4,glow);
  pair(a,floor,a+2,2,light);
  strip(a,0,2,light);
}

/** Continuous longitudinal lighting avoids a succession of bright flashes
 * across the driver's view. The muted cross ribs line up with the road lights. */
export function drawNeonTunnel(fb: FB, s: Seg, horizon: number, focal: number,
                               camX: number, camY: number, fogT: number, haze: Col): void {
  const S1 = s.S1, S2 = s.S2;
  const c1 = fb.w/2 + (s.cx1+s.oC1-camX)*S1, c2 = fb.w/2 + (s.cx2+s.oC2-camX)*S2;
  const w1 = radius*S1, w2 = radius*S2;
  const H1 = TUN_H*S1, H2 = TUN_H*S2;
  const y1 = horizon+(camY-s.y1)*S1, y2 = horizon+(camY-s.y2)*S2;
  const l1 = c1-w1, l2 = c2-w2, r1 = c1+w1, r2 = c2+w2;
  const id = s.neonTunnel ?? 1, p = colours[id], phase = s.i % 16;
  const fog = (c: Col) => mix(c,haze,fogT);
  const rib = phase===8 || phase===9;
  const tile = fog(rib ? mix(p.tile,p.glass,.56) : p.tile);
  const body = fog(night), shadow = fog(ink), glass = fog(p.glass);
  const glow = fog(p.halo), light = fog(p.light);
  // Fade subsidiary trims into the material as their width drops below
  // a pixel. The main guidance strip remains continuous around bends.
  const detail = Math.min(1,Math.max(0,(focal*145/s.cz1-1)*1.5));
  const left = Math.max(l1,l2) > 0, right = Math.min(r1,r2) < fb.w;
  function wall(low: number, high: number, c: Col) {
    const a = y1-H1*low, b = y2-H2*low, v = y1-H1*high, z = y2-H2*high;
    if (left) fb.poly([l1,a,l2,b,l2,z,l1,v],c);
    if (right) fb.poly([r1,a,r2,b,r2,z,r1,v],c);
  }
  function ceiling(l: number, r: number, c: Col) {
    fb.poly([c1+l*w1,y1-H1, c2+l*w2,y2-H2, c2+r*w2,y2-H2, c1+r*w1,y1-H1],c);
  }
  function pair(l: number, r: number, c: Col) {
    ceiling(-r,-l,c);
    ceiling(l,r,c);
  }
  const level = id===1 ? .57 : id===2 ? .46 : .64;
  wall(0,.1,body);
  wall(.1,level,tile);
  wall(level,1,rib ? body : glass);
  if(detail>0){
    const reflected = mix(tile,glow,detail);
    wall(.1,.13,mix(tile,glass,detail));
    wall(.13,.16,reflected);
    wall(.88,1,mix(glass,body,detail));
    wall(level-.04,level,reflected);
    wall(level,level+.09,mix(glass,glow,detail));
    if(id===2) wall(level+.16,level+.18,mix(glass,glow,detail));
    if(id===3) wall(level-.13,level-.1,reflected);
  }
  wall(level,level+.045,light);
  ceiling(-1,1,rib ? shadow : body);
  if (Math.max(y1-H1,y2-H2)<=0) return;
  if(detail>0) pair(.76,1,mix(body,glass,detail));
  const lamp = fog(mix(p.halo,p.core,phase<3 || phase>13 ? .68 : .38));
  if(id===2){
    ceiling(-.35,.35,shadow);
    pair(.24,.29,glow);
    ceiling(-.15,.15,glow);
    ceiling(-.09,.09,lamp);
  } else {
    const offset = id===1 ? .5 : .31;
    pair(offset-.09,offset+.09,shadow);
    pair(offset-.06,offset+.06,glow);
    pair(offset-.032,offset+.032,lamp);
    if(id===3) ceiling(-.03,.03,glow);
  }
}
