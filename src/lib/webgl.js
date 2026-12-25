/** Can this browser give us a WebGL context right now? */
export function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl) && !gl.isContextLost();
  } catch {
    return false;
  }
}
