import { useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Cloud, HardDrive } from 'lucide-react';
import { Avatar, LangToggle } from '../components/ui';
import MenuScene from '../components/MenuScene';
import { MissionsPanel, AchievementsPanel, SettingsPanel, StorePanel, AIPanel } from '../components/panels';
import InventoryScreen from '../components/hud/InventoryScreen';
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

  const extras: { id: Exclude<Panel, null>; label: string }[] = [
    { id: 'missions', label: t('dash.missions') },
    { id: 'inventory', label: t('dash.inventory') },
    { id: 'achievements', label: t('dash.achievements') },
    { id: 'store', label: t('dash.store') },
    { id: 'ai', label: t('dash.ai') },
    { id: 'settings', label: t('dash.settings') },
  ];
  const close = useCallback(() => openPanel(null), [openPanel]);
  const item = 'group flex w-fit items-center gap-3 text-left font-display font-semibold text-bone/75 transition-colors hover:text-bone focus-visible:text-bone disabled:text-bone/30';

  return (
    <div className="relative h-full overflow-hidden">
      <MenuScene character={character} />

      <div className="relative z-10 grid h-full grid-rows-[auto_1fr_auto] gap-6 overflow-y-auto p-5 md:p-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="font-display leading-none font-extrabold text-bone">
            <span className="block text-6xl md:text-8xl">LAST ONE</span>
            <span className="mt-1 block text-xl font-medium text-bone/70 md:text-2xl">{t('app.subtitle')}</span>
          </h1>
          <div className="flex items-center gap-3">
            <span className="on-world hidden items-center gap-1.5 text-sm text-bone/80 sm:flex">
              {user?.mode === 'online' ? <Cloud size={15} /> : <HardDrive size={15} />}
              {user?.mode === 'online' && backendOnline ? t('dash.sync.online') : t('dash.sync.local')}
            </span>
            <LangToggle />
          </div>
        </header>

        <nav className="flex flex-col justify-center gap-1" aria-label={t('dash.mainMenu')}>
          {canContinue && (
            <button className="group mb-3 w-fit max-w-md border-l-4 border-accent py-1 pl-4 text-left" onClick={continueStory} autoFocus>
              <span className="block font-display text-5xl leading-none font-bold text-bone group-hover:text-accent">{t('dash.continue')}</span>
              <span className="mt-1.5 block text-base text-bone/80">
                {chapter.code}: {p(chapter.mission)}
              </span>
            </button>
          )}
          <button className={`${item} text-3xl ${canContinue ? '' : 'mb-3 !text-5xl !font-bold !text-bone hover:!text-accent'}`} onClick={startNew} autoFocus={!canContinue}>
            {t('dash.newGame')}
          </button>
          {progress.chapter === 'complete' && (
            <button className={`${item} text-3xl`} onClick={continueStory}>
              {t('chapter.ending')}
            </button>
          )}
          <button
            className={`${item} text-2xl`}
            onClick={() => {
              sfx('whoosh');
              go('world3d');
            }}
          >
            {t('w3.title')}
          </button>
          {extras.map((n) => (
            <button
              key={n.id}
              className={`${item} text-2xl`}
              onClick={() => {
                sfx('click');
                openPanel(n.id);
              }}
            >
              {n.label}
            </button>
          ))}
          <button className={`${item} text-2xl`} onClick={doLogout}>
            {t('dash.logout')}
          </button>
          {progress.chapter === 'complete' && <p className="mt-3 max-w-xs text-accent">{t('dash.storyDone')}</p>}
        </nav>

        <footer className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex items-center gap-4">
            <Avatar {...character} size={64} />
            <div className="w-56">
              <p className="truncate font-display text-2xl leading-none font-semibold text-bone">{character.name}</p>
              <p className="mt-1 flex justify-between text-sm text-bone/75">
                <span>
                  {t('dash.level')} {level}
                </span>
                <span className="tabular-nums">
                  {progress.xp} / {hi} {t('dash.xp')}
                </span>
              </p>
              <div className="mt-1 h-1 bg-black/60">
                <div className="h-full bg-accent" style={{ width: `${((progress.xp - lo) / (hi - lo)) * 100}%` }} />
              </div>
              <button className="mt-1.5 text-sm text-bone/75 underline underline-offset-4 hover:text-bone" onClick={() => go('character')}>
                {t('char.title')}
              </button>
            </div>
          </div>
          <dl className="on-world flex flex-wrap gap-x-7 gap-y-2">
            {(
              [
                [t('dash.story'), `${storyPct}%`],
                [t('dash.quests'), `${progress.questsDone.length}/${QUESTS.length}`],
                [t('dash.score'), progress.score],
                [t('dash.credits'), progress.credits],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm text-bone/75">{label}</dt>
                <dd className="font-display text-2xl leading-none font-semibold text-bone tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </footer>
      </div>

      <AnimatePresence>
        {panel === 'missions' && <MissionsPanel key="m" onClose={close} />}
        {panel === 'inventory' && <InventoryScreen key="i" onClose={close} />}
        {panel === 'achievements' && <AchievementsPanel key="a" onClose={close} />}
        {panel === 'settings' && <SettingsPanel key="s" onClose={close} />}
        {panel === 'store' && <StorePanel key="st" onClose={close} />}
        {panel === 'ai' && <AIPanel key="ai" onClose={close} />}
      </AnimatePresence>
    </div>
  );
}
