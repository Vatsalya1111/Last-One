/** ORION voice output through the browser's SpeechSynthesis API (where supported). */
import { useSettings } from '../store/settingsStore';
import { useGame } from '../store/gameStore';

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string) {
  const s = useSettings.getState();
  const style = useGame.getState().character.voice;
  if (!voiceSupported() || !s.aiVoice || style === 'off') return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const langCode = s.language === 'hi' ? 'hi-IN' : 'en-US';
  u.lang = langCode;
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(langCode.slice(0, 2)));
  if (voice) u.voice = voice;
  u.rate = style === 'synthetic' ? 0.95 : 1;
  u.pitch = style === 'synthetic' ? 0.6 : 0.95;
  u.volume = s.masterVolume;
  synth.speak(u);
}

export function stopSpeaking() {
  if (voiceSupported()) window.speechSynthesis.cancel();
}
