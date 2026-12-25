import { DataUtils, MathUtils } from 'three';
import { tourUrl } from './materials';

/*
 * Daylight shared by the 3D tour and the Interior showroom: the HDRI that
 * lights and reflects, and the city panorama seen through the windows.
 */

export const HDR_URL = tourUrl('env/hotel_rooftop_balcony_1k.hdr');
export const skyUrl = (size) => tourUrl(`env/sky_${size}.webp`);
/** The tour's own view: the flat has windows on all four sides, so buildings all around (scripts/tour-sky.mjs). */
export const cityUrl = (size) => tourUrl(`env/city_${size}.webp`);

/*
 * The HDRI was shot on a rooftop lawn: its lower half is green, which would
 * tint every ceiling. For lighting we turn the ground into warm grey of the
 * same brightness (the window panorama keeps the real photo), and warm the
 * overcast daylight a little, like a real interior photo's white balance.
 */
export function prepareHdr(tex) {
  const { data, width, height } = tex.image;
  if (!(data instanceof Uint16Array)) return tex;
  const lum = (row) => {
    let sum = 0;
    for (let x = 0; x < width; x += 8) {
      const i = (row * width + x) * 4;
      sum += DataUtils.fromHalfFloat(data[i + 1]);
    }
    return sum;
  };
  const skyFirst = lum(Math.floor(height * 0.1)) > lum(Math.floor(height * 0.9));
  for (let y = 0; y < height; y += 1) {
    const v = skyFirst ? y / height : 1 - y / height; // 0 = zenith, 1 = nadir
    const k = MathUtils.smoothstep(v, 0.5, 0.56);
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = DataUtils.fromHalfFloat(data[i]) * 1.06;
      const g = DataUtils.fromHalfFloat(data[i + 1]);
      const b = DataUtils.fromHalfFloat(data[i + 2]) * 0.86;
      const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) * 1.1;
      data[i] = DataUtils.toHalfFloat(MathUtils.lerp(r, l * 1.04, k));
      data[i + 1] = DataUtils.toHalfFloat(MathUtils.lerp(g, l * 0.98, k));
      data[i + 2] = DataUtils.toHalfFloat(MathUtils.lerp(b, l * 0.9, k));
    }
  }
  tex.needsUpdate = true;
  return tex;
}
