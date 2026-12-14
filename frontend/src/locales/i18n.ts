import en, { type DictKey } from './en';
import hi from './hi';
import { useSettings } from '../store/settingsStore';

export type Lang = 'en' | 'hi';
/** Bilingual content literal used by game data (dialogue, decisions, items). */
export type L = { en: string; hi: string };

const dicts = { en, hi };

function interpolate(s: string, vars?: Record<string, string | number>) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export function translate(lang: Lang, key: DictKey, vars?: Record<string, string | number>) {
  return interpolate(dicts[lang][key] ?? en[key] ?? key, vars);
}

export function pick(lang: Lang, text: L | string | undefined, vars?: Record<string, string | number>) {
  if (!text) return '';
  if (typeof text === 'string') return interpolate(text, vars);
  return interpolate(text[lang] || text.en, vars);
}

/** Hook: returns t() for UI keys and p() for bilingual content. Re-renders on language change. */
export function useT() {
  const lang = useSettings((s) => s.language);
  return {
    lang,
    t: (key: DictKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    p: (text: L | string | undefined, vars?: Record<string, string | number>) => pick(lang, text, vars),
  };
}

/** Non-hook access for engine/services. */
export function currentLang(): Lang {
  return useSettings.getState().language;
}
export function tNow(key: DictKey, vars?: Record<string, string | number>) {
  return translate(currentLang(), key, vars);
}
export function pNow(text: L | string | undefined, vars?: Record<string, string | number>) {
  return pick(currentLang(), text, vars);
}
