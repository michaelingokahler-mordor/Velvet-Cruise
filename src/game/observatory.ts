import { FB, halve, rgb, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';

export const OBSERVATORY_WIDTH = 152;

/** The summit station has two low instrument rooms around the original
 * dome. Build once per renderer at the atlas density, including mipmaps. */
export function observatoryStation(dome: Spr): Spr {
  const density = dome.density ?? 1;
  const target = new FB(OBSERVATORY_WIDTH * density, dome.h);
  const fb = new ScaledSurface(target, density);
  const dark = rgb(0x171d3a), steel = rgb(0x455280), slate = rgb(0x303964);
  const trim = rgb(0x99a8cf), stone = rgb(0x65617c);
  const glass = rgb(0xffc66c) & 0xfeffffff, white = rgb(0xffebad) & 0xfeffffff;
  for (const [x, roof] of [[3, 60], [103, 65]]) {
    // Set-back wings, roof balustrades and narrow warm windows.
    fb.rect(x, roof - 6, 45, 1, trim);
    for (let j = 0; j < 46; j += 5) fb.rect(x + j, roof - 5, 1, 6, steel);
    fb.rect(x, roof, 46, 93 - roof, dark);
    fb.rect(x + 2, roof + 4, 42, 84 - roof, slate);
    fb.rect(x - 1, roof, 48, 2, trim);
    fb.rect(x, roof + 2, 46, 2, steel);
    fb.rect(x, 83, 46, 2, stone);
    for (let j = 0; j < 6; j++) {
      const u = x + 4 + j * 7;
      fb.rect(u - 1, roof + 6, 6, 10, dark);
      fb.rect(u, roof + 7, 4, 7, j === 2 ? steel : glass);
      fb.rect(u, roof + 7, 4, 2, j === 2 ? trim : white);
      fb.rect(u, roof + 10, 4, 1, slate);
    }
  }
  // Copy native texels, preserving the original emissive window mask.
  const left = (target.w - dome.w) / 2;
  for (let y = 0; y < dome.h; y++) for (let x = 0; x < dome.w; x++) {
    const pixel = dome.data[y * dome.w + x];
    if (pixel >>> 24) target.data[y * target.w + left + x] = pixel;
  }
  // Continuous foundation, front stairs and moonlight along the dome track.
  fb.rect(1, 89, 150, 7, dark);
  fb.rect(1, 89, 150, 2, stone);
  fb.rect(36, 44, 80, 1, trim);
  for (let i = 0; i < 5; i++) {
    fb.rect(68 - 2 * i, 81 + i * 3, 16 + 4 * i, 3, slate);
    fb.rect(68 - 2 * i, 81 + i * 3, 16 + 4 * i, 1, trim);
  }
  const station: Spr = {w: target.w, h: target.h, density, data: target.data};
  station.mip = halve(station);
  station.mip.mip = halve(station.mip);
  return station;
}
