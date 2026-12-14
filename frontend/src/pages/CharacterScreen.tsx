import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { Avatar, Logo, RuinBackdrop, LangToggle } from '../components/ui';
import { useT } from '../locales/i18n';
import type { DictKey } from '../locales/en';
import { useGame, type Character } from '../store/gameStore';
import { useUI } from '../store/uiStore';
import { useSettings } from '../store/settingsStore';
import { useAuth } from '../store/authStore';
import { sfx } from '../services/audio';
import { speak, voiceSupported } from '../services/voice';

function Stepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="label">{label}</span>
      <div className="flex items-center gap-2">
        <button className="btn !p-1.5" onClick={() => onChange((value - 1 + max) % max)} aria-label={`${label} -`}>
          <ChevronLeft size={16} />
        </button>
        <span className="w-10 text-center font-display text-sm">
          {value + 1}/{max}
        </span>
        <button className="btn !p-1.5" onClick={() => onChange((value + 1) % max)} aria-label={`${label} +`}>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function CharacterScreen() {
  const { t } = useT();
  const game = useGame();
  const user = useAuth((s) => s.user);
  const [c, setC] = useState<Character>({ ...game.character, name: game.character.name || (user && !user.isGuest ? user.username : '') });
  const go = useUI((s) => s.go);
  const settings = useSettings();
  const upd = (p: Partial<Character>) => {
    sfx('click');
    setC({ ...c, ...p });
  };

  const confirm = () => {
    if (!c.name.trim()) return;
    game.setCharacter({ ...c, name: c.name.trim().slice(0, 20) });
    settings.set({ aiVoice: c.voice !== 'off' && voiceSupported() ? settings.aiVoice : false });
    sfx('success');
    go('dashboard');
  };

  const choice = (key: keyof Character, value: string, labelKey: DictKey) => (
    <button
      key={value}
      onClick={() => upd({ [key]: value } as Partial<Character>)}
      aria-pressed={c[key] === value}
      className={`rounded-md border px-3 py-2 text-sm font-semibold transition ${c[key] === value ? 'border-cyan bg-cyan/15 text-cyan' : 'border-line bg-black/30 text-slate-300 hover:border-cyan/40'}`}
    >
      {t(labelKey)}
    </button>
  );

  return (
    <div className="relative flex h-full items-center justify-center overflow-y-auto p-4">
      <RuinBackdrop rain={false} dim={0.55} />
      <div className="absolute top-4 right-4 z-10">
        <LangToggle />
      </div>
      <motion.div className="relative z-10 my-auto w-full max-w-4xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className="mb-4">
          <Logo small />
        </div>
        <div className="glass hud-corner grid gap-6 rounded-lg p-6 md:grid-cols-[260px_1fr]">
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-xl p-1 ring-2 ring-cyan/40 shadow-[0_0_40px_-10px_#22d3ee]">
              <Avatar {...c} size={220} />
            </div>
            <p className="font-display text-lg tracking-[0.2em]">{c.name || '—'}</p>
            <p className="text-xs text-mute">AURORA-7 · {t(`char.outfit.${c.outfit}` as DictKey)}</p>
          </div>
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-lg tracking-[0.2em] text-cyan uppercase">{t('char.title')}</h2>
              <p className="text-sm text-mute">{t('char.subtitle')}</p>
            </div>
            <div>
              <label htmlFor="cname" className="label">
                {t('char.name')}
              </label>
              <input id="cname" className="field mt-1" maxLength={20} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
            </div>
            <div>
              <span className="label">{t('char.gender')}</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {choice('gender', 'female', 'char.female')}
                {choice('gender', 'male', 'char.male')}
                {choice('gender', 'other', 'char.other')}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stepper label={t('char.avatar')} value={c.face} max={4} onChange={(face) => upd({ face })} />
              <Stepper label={t('char.hair')} value={c.hair} max={5} onChange={(hair) => upd({ hair })} />
              <Stepper label={t('char.skin')} value={c.skin} max={5} onChange={(skin) => upd({ skin })} />
            </div>
            <div>
              <span className="label">{t('char.outfit')}</span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3].map((o) => (
                  <button
                    key={o}
                    onClick={() => upd({ outfit: o })}
                    aria-pressed={c.outfit === o}
                    className={`rounded-md border px-2 py-2 text-xs font-semibold ${c.outfit === o ? 'border-cyan bg-cyan/15 text-cyan' : 'border-line bg-black/30 text-slate-300'}`}
                  >
                    {t(`char.outfit.${o}` as DictKey)}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="label">{t('char.language')}</span>
                <div className="mt-2">
                  <LangToggle />
                </div>
              </div>
              <div>
                <span className="label">{t('char.voice')}</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(['calm', 'synthetic', 'off'] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => {
                        upd({ voice: v });
                        if (v !== 'off' && voiceSupported()) {
                          settings.set({ aiVoice: true });
                          setTimeout(() => speak(t('ai.empty')), 50);
                        }
                      }}
                      aria-pressed={c.voice === v}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${c.voice === v ? 'border-cyan bg-cyan/15 text-cyan' : 'border-line bg-black/30 text-slate-300'}`}
                    >
                      {t(`char.voice.${v}` as DictKey)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button className="btn btn-primary w-full !py-3" onClick={confirm} disabled={!c.name.trim()}>
              <Check size={18} /> {t('char.confirm')}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
