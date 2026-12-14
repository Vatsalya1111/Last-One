import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cpu, Pause, Backpack, Waves, Mountain, Activity, AlertTriangle, Loader2, Play, Home, Settings as SettingsIcon } from 'lucide-react';
import type Phaser from 'phaser';
import { DisasterEngine } from '../game/engine/DisasterEngine';
import { useRuntime } from '../game/engine/runtimeStore';
import { getScenario } from '../game/disasters/registry';
import { useGame } from '../store/gameStore';
import { useUI } from '../store/uiStore';
import { useSettings } from '../store/settingsStore';
import { useT } from '../locales/i18n';
import { CHAPTER_MAP } from '../features/story/chapters';
import { Avatar, StatBar } from '../components/ui';
import { InventoryGrid, SettingsPanel } from '../components/panels';
import OrionChat from '../components/OrionChat';
import { DecisionModal, OutcomeModal, LogModal, SignModal, CompleteModal, FailModal } from '../components/GameModals';
import { setAmbient } from '../services/audio';
import { flushSave } from '../services/saveService';
import { stopSpeaking } from '../services/voice';

function Hud({ onChat, onPause }: { onChat: () => void; onPause: () => void }) {
  const { t, p } = useT();
  const rt = useRuntime();
  const progress = useGame((s) => s.progress);
  const character = useGame((s) => s.character);
  const subtitlesOn = useSettings((s) => s.subtitles);
  const cfg = rt.scenario!;
  const kind = cfg.hazard.kind;
  const hazardLabel = kind === 'flood' ? t('game.hazard') : kind === 'landslide' ? t('game.hazard') : t('game.stability');
  const mm = Math.floor(rt.elapsed / 60);
  const ss = Math.floor(rt.elapsed % 60).toString().padStart(2, '0');

  return (
    <div className="pointer-events-none absolute inset-0 z-20 p-3 md:p-4">
      {/* Top-left: mission */}
      <div className="glass pointer-events-auto max-w-[min(420px,60vw)] rounded-lg p-3">
        <p className="text-[0.6rem] tracking-[0.3em] text-cyan">{p(cfg.mission)}</p>
        <p className="mt-1 text-sm leading-snug">
          <span className="text-mute">{t('game.objective')}: </span>
          {p(rt.objective ?? cfg.objective)}
        </p>
      </div>

      {/* Top-right: hazard + buttons */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2 md:top-4 md:right-4">
        <div className="pointer-events-auto flex gap-2">
          <button className="btn !px-2.5 !py-2" onClick={onChat} title="Tab" aria-label={t('ai.title')}>
            <Cpu size={16} /> <span className="hidden md:inline">ORION</span>
          </button>
          <button className="btn !px-2.5 !py-2" onClick={onPause} title="Esc" aria-label={t('game.pause')}>
            <Pause size={16} />
          </button>
        </div>
        {kind !== 'none' && kind !== 'lockdown' && (
          <div className={`glass w-52 rounded-lg p-3 ${rt.hazard > 70 && rt.hazardActive ? 'glass-danger' : ''}`}>
            <div className="mb-1 flex items-center gap-1.5 text-xs text-mute">
              {kind === 'flood' ? <Waves size={13} /> : kind === 'landslide' ? <Mountain size={13} /> : <Activity size={13} />}
              <span>{hazardLabel}</span>
              <span className="ml-auto font-display text-[0.65rem]">
                {mm}:{ss}
              </span>
            </div>
            {kind === 'quake' ? (
              <StatBar label="" value={rt.stability} color={rt.stability < 40 ? '#f97316' : '#22d3ee'} danger={rt.shaking} compact />
            ) : (
              <StatBar label="" value={rt.hazard} color={kind === 'flood' ? '#38bdf8' : '#a16207'} danger={rt.hazard > 70} compact />
            )}
            {rt.shaking && <p className="mt-1 animate-pulse text-xs font-bold text-danger">⚠ {t('game.hazard')}</p>}
          </div>
        )}
      </div>

      {/* Warning banner */}
      <AnimatePresence>
        {rt.warning && (
          <motion.div
            className="absolute top-24 left-1/2 -translate-x-1/2 rounded-md border border-danger bg-danger/20 px-5 py-2 font-display text-sm tracking-[0.2em] text-orange-100 shadow-[0_0_30px_rgba(249,115,22,0.4)] md:top-6"
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            role="alert"
          >
            <AlertTriangle size={14} className="mr-2 inline" />
            {p(rt.warning)}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-left: vitals */}
      <div className="glass pointer-events-auto absolute bottom-3 left-3 flex w-64 items-center gap-3 rounded-lg p-3 md:bottom-4 md:left-4">
        <div className="shrink-0 rounded-lg ring-1 ring-cyan/40">
          <Avatar {...character} size={48} />
        </div>
        <div className="flex-1 space-y-1.5">
          <StatBar label={t('dash.health')} value={progress.health} color="#ef4444" danger={progress.health < 30} />
          <StatBar label={t('dash.energy')} value={progress.energy} color="#facc15" danger={progress.energy < 20} />
        </div>
      </div>

      {/* Subtitles */}
      <AnimatePresence>
        {rt.subtitle && subtitlesOn && (
          <motion.div
            key={rt.subtitle.text}
            className="absolute bottom-28 left-1/2 w-[min(640px,90vw)] -translate-x-1/2 rounded-md bg-black/75 px-4 py-2 text-center xl:bottom-6"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <span className={`mr-2 font-display text-xs tracking-[0.3em] ${rt.subtitle.tone === 'warn' ? 'text-danger' : rt.subtitle.tone === 'cold' ? 'text-red-400' : 'text-cyan'}`}>ORION</span>
            <span className="text-slate-100">{rt.subtitle.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {rt.inHazard && <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(239,68,68,0.45)]" />}

      <p className="absolute right-4 bottom-4 hidden text-[0.65rem] text-white/40 lg:block">{t('game.controls')}</p>
    </div>
  );
}

export default function GameScreen() {
  const { t } = useT();
  const go = useUI((s) => s.go);
  const chapter = useGame((s) => s.progress.chapter);
  const graphics = useSettings((s) => s.graphics);
  const modal = useRuntime((s) => s.modal);
  const hasScenario = useRuntime((s) => !!s.scenario);
  const [runId, setRunId] = useState(0);
  const [engine, setEngine] = useState<DisasterEngine | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatWide, setChatWide] = useState(false);
  const [pauseTab, setPauseTab] = useState<'menu' | 'inventory' | 'settings'>('menu');
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const [loading, setLoading] = useState(true);

  // The scenario is pinned when the screen opens and only advances when the player presses
  // "Continue" — completing a scenario moves the story chapter forward immediately, and the
  // completion modal must stay on screen until then.
  const [scenarioId, setScenarioId] = useState(() => CHAPTER_MAP[chapter]?.scenario);

  useEffect(() => {
    if (!scenarioId) go(chapter === 'ending' ? 'ending' : 'dashboard');
  }, [scenarioId, chapter, go]);

  // Boot engine + Phaser for the current scenario. Re-runs on retry / next chapter.
  useEffect(() => {
    if (!scenarioId) return;
    let cancelled = false;
    const cfg = getScenario(scenarioId);
    const eng = new DisasterEngine(cfg);
    setEngine(eng);
    setLoading(true);
    setAmbient(cfg.theme.ambient);
    (async () => {
      const [{ default: PhaserLib }, { ScenarioScene }] = await Promise.all([import('phaser'), import('../game/scenes/ScenarioScene')]);
      if (cancelled || !hostRef.current) return;
      const game = new PhaserLib.Game({
        type: PhaserLib.AUTO,
        parent: hostRef.current,
        backgroundColor: '#05080c',
        scale: { mode: PhaserLib.Scale.RESIZE, width: '100%', height: '100%' },
        physics: { default: 'arcade', arcade: { debug: false } },
        render: { antialias: graphics !== 'low', pixelArt: false, powerPreference: 'high-performance' },
        fps: { target: 60 },
        banner: false,
        audio: { noAudio: true },
      });
      game.scene.add('scenario', ScenarioScene, true, { engine: eng });
      gameRef.current = game;
      // Dev-only hook for automated play-testing; stripped from production builds.
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__lastone = { engine: eng, game, useGame, useRuntime };
      setLoading(false);
    })();
    return () => {
      cancelled = true;
      gameRef.current?.destroy(true);
      gameRef.current = null;
      stopSpeaking();
      useRuntime.getState().set({ scenario: null, modal: null, subtitle: null, warning: null, prompt: null });
    };
    // graphics intentionally excluded: changing quality applies on next scenario load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, runId]);

  const togglePause = useCallback(() => {
    const m = useRuntime.getState().modal;
    if (m?.type === 'pause') useRuntime.getState().set({ modal: null });
    else if (!m) {
      setPauseTab('menu');
      useRuntime.getState().set({ modal: { type: 'pause' } });
    }
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const typing = (document.activeElement as HTMLElement | null)?.tagName === 'INPUT';
      if (e.key === 'Tab') {
        e.preventDefault();
        setChatOpen((o) => !o);
        return;
      }
      if (typing) return;
      if (e.key === 'Escape') {
        if (chatOpen) setChatOpen(false);
        else togglePause();
      }
      if (e.key.toLowerCase() === 'i' && !useRuntime.getState().modal) {
        setPauseTab('inventory');
        useRuntime.getState().set({ modal: { type: 'pause' } });
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [togglePause, chatOpen]);

  const toDashboard = async () => {
    await flushSave();
    go('dashboard');
  };

  const nextChapter = () => {
    const ch = useGame.getState().progress.chapter;
    const next = CHAPTER_MAP[ch].scenario;
    if (next) {
      setScenarioId(next);
      setRunId((r) => r + 1);
    } else go('ending');
  };

  const retry = () => {
    engine?.restoreCheckpoint();
    setRunId((r) => r + 1);
  };

  return (
    <div className="relative h-full overflow-hidden bg-ink">
      <div ref={hostRef} className="absolute inset-0" />
      {loading && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-ink">
          <Loader2 className="animate-spin text-cyan" size={36} />
        </div>
      )}
      {engine && hasScenario && (
        <Hud
          onChat={() => setChatOpen((o) => !o)}
          onPause={togglePause}
        />
      )}

      {/* ORION side panel */}
      <AnimatePresence>
        {chatOpen && (
          <motion.aside
            className={`glass absolute top-20 right-3 bottom-3 z-30 flex flex-col overflow-hidden rounded-lg md:top-4 ${chatWide ? 'w-[min(560px,94vw)]' : 'w-[min(360px,94vw)]'}`}
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
          >
            <OrionChat compact onToggleSize={() => setChatWide((w) => !w)} expanded={chatWide} />
          </motion.aside>
        )}
      </AnimatePresence>

      {engine && modal?.type === 'decision' && <DecisionModal key={modal.decision.id + modal.openedAt} engine={engine} decision={modal.decision} openedAt={modal.openedAt} />}
      {engine && modal?.type === 'outcome' && <OutcomeModal engine={engine} outcome={modal.outcome} />}
      {engine && modal?.type === 'log' && <LogModal engine={engine} logId={modal.logId} />}
      {engine && modal?.type === 'sign' && <SignModal engine={engine} />}
      {modal?.type === 'complete' && (
        <CompleteModal score={modal.score} breakdown={modal.breakdown} nextScenario={modal.nextScenario} onNext={nextChapter} onHome={toDashboard} />
      )}
      {modal?.type === 'fail' && <FailModal reason={modal.reason} onRetry={retry} onHome={() => { engine?.restoreCheckpoint(); void toDashboard(); }} />}

      {modal?.type === 'pause' && pauseTab !== 'settings' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm">
          <div className="glass hud-corner w-full max-w-2xl rounded-lg p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display tracking-[0.3em] text-cyan">{t('game.paused')}</h2>
              <div className="flex gap-1">
                {(['menu', 'inventory'] as const).map((tab) => (
                  <button key={tab} onClick={() => setPauseTab(tab)} className={`rounded px-3 py-1 text-xs font-bold uppercase ${pauseTab === tab ? 'bg-cyan text-ink' : 'bg-black/40 text-mute'}`}>
                    {tab === 'menu' ? t('game.pause') : t('inv.title')}
                  </button>
                ))}
              </div>
            </div>
            {pauseTab === 'menu' ? (
              <div className="grid gap-2">
                <button className="btn btn-primary !py-3" onClick={togglePause} autoFocus>
                  <Play size={16} /> {t('game.resume')}
                </button>
                <button className="btn !py-3" onClick={() => setPauseTab('inventory')}>
                  <Backpack size={16} /> {t('inv.title')}
                </button>
                <button className="btn !py-3" onClick={() => setPauseTab('settings')}>
                  <SettingsIcon size={16} /> {t('set.title')}
                </button>
                <button className="btn !py-3" onClick={() => { engine?.restoreCheckpoint(false); void toDashboard(); }}>
                  <Home size={16} /> {t('game.exitToMenu')}
                </button>
                <p className="mt-2 text-center text-xs text-mute">{t('game.controls')}</p>
              </div>
            ) : (
              <div className="max-h-[60vh] overflow-y-auto">
                <InventoryGrid />
              </div>
            )}
          </div>
        </div>
      )}
      {modal?.type === 'pause' && pauseTab === 'settings' && <SettingsPanel onClose={() => setPauseTab('menu')} />}
    </div>
  );
}
