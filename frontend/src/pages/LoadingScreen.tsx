import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Logo, RuinBackdrop, LangToggle } from '../components/ui';
import { useT } from '../locales/i18n';
import { useUI } from '../store/uiStore';
import { useAuth } from '../store/authStore';
import { useGame } from '../store/gameStore';
import { api, checkHealth } from '../services/api';
import { attachSaves } from '../services/saveService';
import { unlockAudio, sfx } from '../services/audio';

/** Real preloading: Phaser chunk, backend health, AI status, saved session. */
export default function LoadingScreen() {
  const { t } = useT();
  const go = useUI((s) => s.go);
  const online = useUI((s) => s.backendOnline);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(t('loading.step.engine'));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const bump = (p: number) => alive && setProgress((x) => Math.max(x, p));
      bump(8);
      const phaser = import('phaser').then(() => bump(55));
      setStep(t('loading.step.network'));
      const healthy = await checkHealth();
      useUI.getState().setBackendOnline(healthy);
      if (healthy) {
        try {
          const st = await api<{ llm: boolean }>('/api/ai/status', { timeoutMs: 3000 });
          useUI.getState().setLlm(!!st.llm);
        } catch {
          useUI.getState().setLlm(false);
        }
      }
      bump(70);
      setStep(t('loading.step.world'));
      const user = await useAuth.getState().restore();
      if (user) await attachSaves(user.key);
      bump(85);
      await phaser;
      await new Promise((r) => setTimeout(r, 400));
      bump(100);
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const proceed = () => {
      unlockAudio();
      sfx('whoosh');
      const user = useAuth.getState().user;
      if (!user) go('auth');
      else go(useGame.getState().hasCharacter ? 'dashboard' : 'character');
    };
    window.addEventListener('keydown', proceed, { once: true });
    window.addEventListener('pointerdown', proceed, { once: true });
    return () => {
      window.removeEventListener('keydown', proceed);
      window.removeEventListener('pointerdown', proceed);
    };
  }, [ready, go]);

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden scanlines">
      <RuinBackdrop />
      <div className="absolute top-4 right-4 z-10">
        <LangToggle />
      </div>
      <motion.div className="relative z-10 flex flex-col items-center px-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2 }}>
        <div className="flicker">
          <Logo />
        </div>
        <motion.p className="mt-10 text-center text-lg text-slate-300 md:text-xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 1.5 }}>
          {t('loading.line1')}
          <br />
          <span className="text-danger">{t('loading.line2')}</span>
        </motion.p>
        <div className="mt-12 w-72 md:w-96">
          <div className="h-1 overflow-hidden rounded bg-white/10">
            <div className="h-full bg-cyan shadow-[0_0_12px_#22d3ee] transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-[0.7rem] tracking-[0.2em] text-mute uppercase">
            <span>{ready ? (online ? t('loading.online') : t('loading.offline')) : step}</span>
            <span>{Math.round(progress)}%</span>
          </div>
        </div>
        {ready && (
          <motion.p className="mt-10 font-display text-xs tracking-[0.4em] text-cyan uppercase" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 2 }}>
            {t('loading.ready')}
          </motion.p>
        )}
      </motion.div>
      <p className="absolute bottom-4 z-10 font-display text-[0.6rem] tracking-[0.4em] text-white/30">{t('app.tagline')}</p>
    </div>
  );
}
