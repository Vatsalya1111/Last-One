/**
 * Procedural audio with the Web Audio API — no audio files to download.
 * Ambient beds (wind/rain/hum/storm) + short synthesized sound effects.
 */
import { useSettings } from '../store/settingsStore';

type Sfx =
  | 'step'
  | 'jump'
  | 'land'
  | 'splash'
  | 'thunder'
  | 'rubble'
  | 'glass'
  | 'radio'
  | 'static'
  | 'impact'
  | 'heartbeat'
  | 'click'
  | 'pickup'
  | 'damage'
  | 'success'
  | 'fail'
  | 'alarm'
  | 'type'
  | 'levelup'
  | 'achievement'
  | 'heal'
  | 'quake'
  | 'whoosh'
  | 'orion';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let ambient: { stop: () => void; kind: string } | null = null;

function ensure(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(master);
    sfxBus.connect(master);
    master.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function applyVolumes() {
  const s = useSettings.getState();
  if (!master || !musicBus || !sfxBus) return;
  master.gain.value = s.masterVolume;
  musicBus.gain.value = s.musicVolume * 0.6;
  sfxBus.gain.value = s.sfxOn ? s.sfxVolume : 0;
}
useSettings.subscribe(applyVolumes);

/** Must be called from a user gesture once (browsers block autoplay). */
export function unlockAudio() {
  ensure();
}

function noiseBuffer(c: AudioContext, seconds = 2) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slideTo?: number, delay = 0) {
  const c = ensure();
  if (!c || !sfxBus) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noiseBurst(dur: number, vol = 0.3, freq = 800) {
  const c = ensure();
  if (!c || !sfxBus) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, Math.max(0.2, dur));
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t);
  src.stop(t + dur);
}

export function sfx(name: Sfx) {
  if (!useSettings.getState().sfxOn) return;
  switch (name) {
    case 'click':
      return tone(900, 0.05, 'square', 0.05);
    case 'type':
      return tone(1400 + Math.random() * 300, 0.02, 'square', 0.015);
    case 'step':
      return noiseBurst(0.07 + Math.random() * 0.03, 0.09 + Math.random() * 0.04, 420 + Math.random() * 260);
    case 'jump':
      return noiseBurst(0.14, 0.1, 900);
    case 'land':
      return noiseBurst(0.2, 0.3, 260);
    case 'splash':
      return noiseBurst(0.22, 0.12 + Math.random() * 0.06, 1500 + Math.random() * 600);
    case 'thunder':
      noiseBurst(0.5, 0.35, 420);
      noiseBurst(3.2, 0.55, 110);
      return noiseBurst(1.8, 0.3, 190);
    case 'rubble':
      noiseBurst(0.18, 0.4, 900);
      return noiseBurst(0.7, 0.45, 210);
    case 'glass':
      [2300, 3100, 3900, 5200, 2700].forEach((f, i) => tone(f * (0.9 + Math.random() * 0.2), 0.16 + Math.random() * 0.2, 'triangle', 0.05, undefined, i * 0.045));
      return noiseBurst(0.35, 0.3, 6500);
    case 'radio':
      noiseBurst(0.09, 0.07, 2600);
      return tone(1050, 0.05, 'sine', 0.03, undefined, 0.05);
    case 'static':
      noiseBurst(0.5, 0.16, 3800);
      return noiseBurst(1.4, 0.07, 1900);
    case 'impact':
      noiseBurst(0.4, 0.7, 900);
      noiseBurst(3.6, 0.9, 95);
      return tone(58, 2.6, 'sine', 0.5, 24);
    case 'heartbeat':
      tone(62, 0.2, 'sine', 0.42, 40);
      return tone(54, 0.24, 'sine', 0.32, 36, 0.26);
    case 'pickup':
      tone(660, 0.08, 'triangle', 0.15);
      return tone(990, 0.12, 'triangle', 0.15, undefined, 0.07);
    case 'heal':
      return tone(440, 0.35, 'sine', 0.15, 880);
    case 'damage':
      noiseBurst(0.25, 0.35, 500);
      return tone(160, 0.25, 'sawtooth', 0.12, 60);
    case 'success':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, undefined, i * 0.09));
      return;
    case 'levelup':
    case 'achievement':
      [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'square', 0.06, undefined, i * 0.07));
      return;
    case 'fail':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.08, undefined, i * 0.18));
      return;
    case 'alarm':
      for (let i = 0; i < 3; i++) tone(880, 0.18, 'square', 0.08, 660, i * 0.32);
      return;
    case 'quake':
      return noiseBurst(1.6, 0.6, 120);
    case 'whoosh':
      return noiseBurst(0.6, 0.25, 2400);
    case 'orion':
      tone(1200, 0.06, 'sine', 0.06);
      return tone(1800, 0.08, 'sine', 0.05, undefined, 0.06);
  }
}

/** Looping ambient bed. kind: wind | rain | hum | storm | none */
export function setAmbient(kind: 'wind' | 'rain' | 'hum' | 'storm' | 'space' | 'none') {
  if (ambient?.kind === kind) return;
  ambient?.stop();
  ambient = null;
  if (kind === 'none') return;
  const c = ensure();
  if (!c || !musicBus) return;
  const nodes: AudioScheduledSourceNode[] = [];
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(1, c.currentTime + 2);
  out.connect(musicBus);

  // Low drone shared by all beds.
  const drone = c.createOscillator();
  drone.type = 'sawtooth';
  drone.frequency.value = kind === 'hum' ? 55 : kind === 'space' ? 41 : 48;
  const droneF = c.createBiquadFilter();
  droneF.type = 'lowpass';
  droneF.frequency.value = kind === 'hum' ? 300 : 180;
  const droneG = c.createGain();
  droneG.gain.value = kind === 'hum' ? 0.08 : 0.05;
  drone.connect(droneF).connect(droneG).connect(out);
  nodes.push(drone);

  const fifth = c.createOscillator();
  fifth.type = 'sine';
  fifth.frequency.value = drone.frequency.value * 1.5;
  const fifthG = c.createGain();
  fifthG.gain.value = 0.03;
  fifth.connect(fifthG).connect(out);
  nodes.push(fifth);

  if (kind !== 'hum') {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c, 3);
    n.loop = true;
    const f = c.createBiquadFilter();
    f.type = kind === 'wind' || kind === 'space' ? 'bandpass' : 'highpass';
    f.frequency.value = kind === 'wind' ? 500 : kind === 'space' ? 300 : 1200;
    const g = c.createGain();
    g.gain.value = kind === 'storm' ? 0.22 : kind === 'rain' ? 0.16 : 0.08;
    // slow LFO on the wind
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoG = c.createGain();
    lfoG.gain.value = kind === 'wind' ? 250 : 80;
    lfo.connect(lfoG).connect(f.frequency);
    nodes.push(lfo);
    n.connect(f).connect(g).connect(out);
    nodes.push(n);
  }
  nodes.forEach((nd) => nd.start());
  ambient = {
    kind,
    stop: () => {
      const t = c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 1);
      setTimeout(() => {
        nodes.forEach((nd) => {
          try {
            nd.stop();
          } catch {
            /* already stopped */
          }
        });
        out.disconnect();
      }, 1200);
    },
  };
}

let river: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** Rushing water, 0 to 1 for how close it is. Null stops it. */
export function setRiver(level: number | null) {
  if (level === null) {
    river?.src.stop();
    river?.gain.disconnect();
    river = null;
    return;
  }
  if (!river) {
    const c = ensure();
    if (!c || !sfxBus) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 4);
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    const gain = c.createGain();
    gain.gain.value = 0;
    src.connect(f).connect(gain).connect(sfxBus);
    src.start();
    river = { src, gain };
  }
  river.gain.gain.setTargetAtTime(level * 0.3, river.gain.context.currentTime, 0.4);
}
