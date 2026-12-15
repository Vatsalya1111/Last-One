let webgl2: boolean | null = null;

export function hasWebGL2() {
  if (webgl2 === null) {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    webgl2 = !!gl;
  }
  return webgl2;
}

/** 3D needs a mouse or trackpad for now: there are no touch controls yet. */
export const can3D = () => hasWebGL2() && window.matchMedia('(any-pointer: fine)').matches;
