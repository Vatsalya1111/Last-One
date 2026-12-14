import { AnimatePresence, motion } from 'framer-motion';
import { Play, RotateCcw, Target, Backpack, Cpu, Trophy, Settings, LogOut, ShoppingCart, Cloud, HardDrive, Coins, Star, Activity, UserPen } from 'lucide-react';
import { Avatar, Logo, RuinBackdrop, StatBar, LangToggle } from '../components/ui';
import { MissionsPanel, InventoryPanel, AchievementsPanel, SettingsPanel, StorePanel, AIPanel } from '../components/panels';
import { useT } from '../locales/i18n';
import { useGame, levelFor, xpForLevel } from '../store/gameStore';
import { useUI, type Panel } from '../store/uiStore';
import { useAuth } from '../store/authStore';
import { CHAPTER_MAP, CHAPTERS, chapterIndex } from '../features/story/chapters';
import { QUESTS } from '../features/quests/quests';
import { detachSaves, flushSave } from '../services/saveService';
import { sfx } from '../services/audio';

export default function Dashboard() {
  const { t, p } = useT();
  const { character, progress, newGame } = useGame();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const { panel, openPanel, go, ask, backendOnline } = useUI();
  const level = levelFor(progress.xp);
  const lo = xpForLevel(level);
  const hi = xpForLevel(level + 1);
  const chapter = CHAPTER_MAP[progress.chapter];
  const storyPct = Math.round((chapterIndex(progress.chapter) / (CHAPTERS.length - 1)) * 100);
  const canContinue = progress.started && progress.chapter !== 'complete';

  const continueStory = () => {
    sfx('whoosh');
    if (progress.chapter === 'ending' || progress.chapter === 'complete') go('ending');
    else go('game');
  };
  const startNew = () => {
    const begin = () => {
      newGame();
      sfx('whoosh');
      go('intro');
    };
    if (progress.started) ask({ message: t('dash.confirmNew'), danger: true, onConfirm: begin });
    else begin();
  };
  const doLogout = async () => {
    await flushSave();
    detachSaves();
    await logout();
    go('auth');
  };

  const nav: { id: Panel; label: string; icon: React.ReactNode }[] = [
    { id: 'missions', label: t('dash.missions'), icon: <Target size={20} /> },
    { id: 'inventory', label: t('dash.inventory'), icon: <Backpack size={20} /> },
    { id: 'ai', label: t('dash.ai'), icon: <Cpu size={20} /> },
    { id: 'achievements', label: t('dash.achievements'), icon: <Trophy size={20} /> },
    { id: 'store', label: t('dash.store'), icon: <ShoppingCart size={20} /> },
    { id: 'settings', label: t('dash.settings'), icon: <Settings size={20} /> },
  ];
  const close = () => openPanel(null);

  return (
    <div className="relative h-full overflow-y-auto">
      <RuinBackdrop dim={0.25} />
      <div className="relative z-10 mx-auto flex min-h-full max-w-7xl flex-col gap-5 p-4 md:p-6">
        {/* Top bar */}
        <header className="glass flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-2.5">
          <Logo small />
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs text-mute sm:flex">
              {user?.mode === 'online' ? <Cloud size={14} className="text-ok" /> : <HardDrive size={14} className="text-amber-300" />}
              {user?.mode === 'online' && backendOnline ? t('dash.sync.online') : t('dash.sync.local')}
            </span>
            <LangToggle />
            <button className="btn !px-3 !py-1.5" onClick={doLogout}>
              <LogOut size={16} /> <span className="hidden sm:inline">{t('dash.logout')}</span>
            </button>
          </div>
        </header>

        <div className="grid flex-1 gap-5 lg:grid-cols-[320px_1fr]">
          {/* Profile */}
          <motion.aside className="glass hud-corner flex flex-col gap-4 rounded-lg p-5" initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
            <div className="flex items-center gap-4">
              <div className="rounded-xl ring-2 ring-cyan/40">
                <Avatar {...character} size={84} />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-lg tracking-wider">{character.name}</p>
                <p className="text-xs text-mute">
                  {user?.isGuest ? t('dash.guest') : `@${user?.username}`}
                </p>
                <button className="mt-1 flex items-center gap-1 text-xs text-cyan hover:underline" onClick={() => go('character')}>
                  <UserPen size={12} /> {t('char.title')}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md bg-black/40 p-2">
                <Star size={14} className="mx-auto text-cyan" />
                <p className="font-display text-xl">{level}</p>
                <p className="text-[0.6rem] tracking-widest text-mute uppercase">{t('dash.level')}</p>
              </div>
              <div className="rounded-md bg-black/40 p-2">
                <Activity size={14} className="mx-auto text-ok" />
                <p className="font-display text-xl">{progress.score}</p>
                <p className="text-[0.6rem] tracking-widest text-mute uppercase">{t('dash.score')}</p>
              </div>
              <div className="rounded-md bg-black/40 p-2">
                <Coins size={14} className="mx-auto text-amber-300" />
                <p className="font-display text-xl">{progress.credits}</p>
                <p className="text-[0.6rem] tracking-widest text-mute uppercase">{t('dash.credits')}</p>
              </div>
            </div>
            <StatBar label={`${t('dash.xp')} · ${t('dash.level')} ${level + 1}`} value={progress.xp - lo} max={hi - lo} color="#a78bfa" />
            <StatBar label={t('dash.health')} value={progress.health} color="#ef4444" danger={progress.health < 30} />
            <StatBar label={t('dash.energy')} value={progress.energy} color="#facc15" danger={progress.energy < 20} />
            <div className="rounded-md border border-line bg-black/30 p-3 text-sm">
              <p className="label mb-1">{t('dash.quests')}</p>
              <p className="font-display text-lg">
                {progress.questsDone.length} / {QUESTS.length}
              </p>
            </div>
          </motion.aside>

          {/* Story */}
          <motion.main className="flex flex-col gap-5" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <section className="glass hud-corner relative overflow-hidden rounded-lg p-6 md:p-8">
              <div className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-cyan/10 blur-3xl" />
              <p className="label">{t('dash.welcome', { name: character.name })}</p>
              <h2 className="mt-2 font-display text-2xl tracking-[0.15em] md:text-3xl">{progress.started ? t(chapter.titleKey) : t('dash.noSave')}</h2>
              {progress.started && (
                <p className="mt-2 text-lg text-cyan-100">
                  <span className="text-mute">{t('dash.currentMission')}: </span>
                  {chapter.code} — {p(chapter.mission)}
                </p>
              )}
              {progress.chapter === 'complete' && <p className="mt-2 text-amber-200">{t('dash.storyDone')}</p>}
              <div className="mt-5 max-w-lg">
                <StatBar label={t('dash.story')} value={storyPct} color="#22d3ee" />
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button className="btn btn-primary !px-6 !py-3 !text-base" onClick={continueStory} disabled={!canContinue}>
                  <Play size={18} /> {t('dash.continue')}
                </button>
                <button className="btn !px-6 !py-3 !text-base" onClick={startNew}>
                  <RotateCcw size={18} /> {t('dash.newGame')}
                </button>
              </div>
            </section>

            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {nav.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    sfx('click');
                    openPanel(n.id);
                  }}
                  className="glass group flex flex-col items-start gap-3 rounded-lg p-4 text-left transition hover:border-cyan/50 hover:bg-cyan/5"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-md bg-cyan/10 text-cyan transition group-hover:bg-cyan group-hover:text-ink">{n.icon}</span>
                  <span className="font-display text-xs tracking-[0.2em] uppercase">{n.label}</span>
                </button>
              ))}
            </section>
          </motion.main>
        </div>
        <p className="text-center font-display text-[0.6rem] tracking-[0.4em] text-white/30">{t('app.tagline')}</p>
      </div>

      <AnimatePresence>
        {panel === 'missions' && <MissionsPanel key="m" onClose={close} />}
        {panel === 'inventory' && <InventoryPanel key="i" onClose={close} />}
        {panel === 'achievements' && <AchievementsPanel key="a" onClose={close} />}
        {panel === 'settings' && <SettingsPanel key="s" onClose={close} />}
        {panel === 'store' && <StorePanel key="st" onClose={close} />}
        {panel === 'ai' && <AIPanel key="ai" onClose={close} />}
      </AnimatePresence>
    </div>
  );
}
