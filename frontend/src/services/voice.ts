/** ORION voice output through the browser's SpeechSynthesis API (where supported). */
import { useSettings } from '../store/settingsStore';
import { useGame } from '../store/gameStore';

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export interface Speech {
  /** ORION as it really is: slow and as deep as the browser's voice goes. */
  menace?: boolean;
  onStart?: () => void;
  onWord?: () => void;
  onEnd?: () => void;
}
/** Deep voices that come with Windows, macOS and Chrome. */
const DEEP = /david|mark|george|guy|daniel|fred|ravi|hemant|madhur|\bmale\b/i;

/** Says a line as ORION. Returns false when there is no voice to say it with. */
export function speak(text: string, o: Speech = {}): boolean {
  const s = useSettings.getState();
  const style = useGame.getState().character.voice;
  if (!voiceSupported() || !s.aiVoice || style === 'off') return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const langCode = s.language === 'hi' ? 'hi-IN' : 'en-US';
  u.lang = langCode;
  const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(langCode.slice(0, 2)));
  const voice = (o.menace && voices.find((v) => DEEP.test(v.name))) || voices[0];
  if (voice) u.voice = voice;
  u.rate = style === 'synthetic' ? 0.95 : 1;
  u.pitch = style === 'synthetic' ? 0.6 : 0.95;
  u.volume = s.masterVolume;
  if (o.menace) {
    u.rate = 0.78;
    u.pitch = 0.1;
  }
  if (o.onStart) u.onstart = o.onStart;
  if (o.onWord) u.onboundary = o.onWord;
  if (o.onEnd) u.onend = o.onEnd;
  // Chrome drops the events of an utterance that nothing refers to any more.
  current = u;
  synth.speak(u);
  return true;
}
let current: SpeechSynthesisUtterance | null = null;

export function stopSpeaking() {
  if (current) current.onend = current.onstart = current.onboundary = null;
  current = null;
  if (voiceSupported()) window.speechSynthesis.cancel();
}
