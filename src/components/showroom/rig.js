import { SPAWN } from './layout';

/*
 * The visitor's state, shared between the page (joystick, minimap, search)
 * and the 3D scene, as one plain mutable object: it changes every frame,
 * so it never goes through React state. No three.js here.
 */
export function createRig() {
  return {
    x: SPAWN.x,
    z: SPAWN.z,
    yaw: SPAWN.yaw,
    pitch: -0.04,
    vx: 0,
    vz: 0,
    keys: { f: 0, b: 0, l: 0, r: 0, run: false },
    joy: { x: 0, y: 0 }, // virtual joystick, −1…1, y > 0 = forward
    enabled: false, // walking / looking allowed (entered, no panel open)
    goTo: null, // { x, z, yaw, pitch }: the scene walks there smoothly
    walking: false,
  };
}

export const resetKeys = (rig) => Object.assign(rig.keys, { f: 0, b: 0, l: 0, r: 0, run: false });
