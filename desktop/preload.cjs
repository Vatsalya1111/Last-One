/** F3: live figures about the machine the game runs on. Everything shown is measured, nothing is estimated. */
const { ipcRenderer } = require('electron');

let panel = null;
let stop = null;

function graphicsChip() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  // "ANGLE (Intel, Intel(R) Graphics (0x0000A7AB) Direct3D11 ...)" -> "Intel(R) Graphics"
  return (/ANGLE \([^,]+, (.+?)(?: \(0x| Direct3D)/.exec(name) ?? [, name])[1];
}

async function open() {
  const machine = await ipcRenderer.invoke('machine');
  const gpu = graphicsChip();
  panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:9999;pointer-events:none;background:rgba(0,0,0,.78);color:#ece8df;padding:8px 14px;font:600 15px/1.45 "Barlow",sans-serif;white-space:pre;text-align:center';
  document.body.append(panel);
  const times = [];
  let last = performance.now();
  let raf = requestAnimationFrame(function frame(now) {
    times.push(now - last);
    last = now;
    raf = requestAnimationFrame(frame);
  });
  const draw = async () => {
    const load = await ipcRenderer.invoke('load');
    if (!panel || !times.length) return;
    const sorted = times.splice(0).sort((a, b) => a - b);
    const mean = sorted.reduce((s, t) => s + t, 0) / sorted.length;
    const slow = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
    panel.textContent = `Processor: ${machine.cpu} (${machine.threads} threads)\nGraphics: ${gpu}\n${Math.round(1000 / mean)} FPS   frame ${mean.toFixed(1)} ms   slowest 1% ${slow.toFixed(1)} ms   CPU ${Math.round(load.cpu)}%   memory ${Math.round(load.memory)} MB`;
  };
  const id = setInterval(draw, 1000);
  stop = () => {
    clearInterval(id);
    cancelAnimationFrame(raf);
    panel?.remove();
    panel = stop = null;
  };
}

window.addEventListener('keydown', (e) => {
  if (e.repeat || (e.key !== 'F3' && e.key !== 'F11')) return;
  e.preventDefault();
  if (e.key === 'F11') ipcRenderer.send('fullscreen');
  else if (stop) stop();
  else open();
}, true);
