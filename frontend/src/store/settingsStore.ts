import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Graphics = 'low' | 'medium' | 'high';
export type TextSize = 'sm' | 'md' | 'lg';

export interface SettingsState {
  language: 'en' | 'hi';
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  sfxOn: boolean;
  graphics: Graphics;
  aiVoice: boolean;
  textSize: TextSize;
  subtitles: boolean;
  /** Play missions in 3D where a 3D version exists. */
  world3d: boolean;
  /** Mouse look speed, 1 is normal. */
  mouseSpeed: number;
  /** Pushing the mouse forward looks down. */
  invertY: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

export const defaultSettings = {
  language: 'en' as const,
  masterVolume: 0.7,
  musicVolume: 0.5,
  sfxVolume: 0.8,
  sfxOn: true,
  graphics: 'high' as Graphics,
  aiVoice: false,
  textSize: 'md' as TextSize,
  subtitles: true,
  world3d: true,
  mouseSpeed: 1,
  invertY: false,
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,
      set: (patch) => set(patch),
    }),
    { name: 'lastone.settings' },
  ),
);

export function settingsSnapshot() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { set: _set, ...rest } = useSettings.getState();
  return rest;
}

// Apply text size + document language globally.
const scale: Record<TextSize, number> = { sm: 0.9, md: 1, lg: 1.15 };
function applyDom(s: SettingsState) {
  document.documentElement.style.setProperty('--text-scale', String(scale[s.textSize]));
  document.documentElement.lang = s.language;
}
applyDom(useSettings.getState());
useSettings.subscribe(applyDom);
