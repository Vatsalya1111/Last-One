import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Backpack, Loader2, Map as MapIcon, Play, Home, Settings as SettingsIcon } from 'lucide-react';
import type Phaser from 'phaser';
import { DisasterEngine } from '../game/engine/DisasterEngine';
import { useRuntime } from '../game/engine/runtimeStore';
import { getScenario } from '../game/disasters/registry';
import { spawnPoint, worldFor, worldRules } from '../game/world3d/missions';
import type { World3DSpec } from '../game/world3d/spec';
import { pointer, releaseKeys, releasePointer, resetWorld, useWorld } from '../game/world3d/state';
import { useControls } from '../game/world3d/useControls';
import { MouseHint } from '../components/hud/MouseHint';
import { WakeUp } from '../components/WakeUp';
import { WorldGuard } from '../components/WorldGuard';
import { useGame } from '../store/gameStore';
import { useUI } from '../store/uiStore';
import { useSettings } from '../store/settingsStore';
import { useT } from '../locales/i18n';
import { CHAPTER_MAP } from '../features/story/chapters';
import { SettingsPanel } from '../components/panels';
import Hud from '../components/hud/Hud';
import InventoryScreen from '../components/hud/InventoryScreen';
import { MapOverlay } from '../components/hud/Navigation';
import { activateSelectedSlot, selectSlot } from '../components/hud/QuickBar';
import OrionChat from '../components/OrionChat';
import { DecisionModal, OutcomeModal, LogModal, SignModal, FailModal } from '../components/GameModals';
import { SurvivalReport } from '../components/SurvivalReport';
import { setAmbient } from '../services/audio';
import { flushSave } from '../services/saveService';
import { stopSpeaking } from '../services/voice';

// 3D code stays out of the download for missions played in 2D.
const MissionWorld = lazy(() => import('../game/world3d/MissionWorld'));
const WorldLoading = lazy(() => import('../components/WorldLoading'));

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
  const [pauseTab, setPauseTab] = useState<'menu' | 'settings'>('menu');
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const [loading, setLoading] = useState(true);
  /** Set when this mission runs in 3D; null means the 2D scene. */
  const [spec, setSpec] = useState<World3DSpec | null>(null);
  /** Counts engines, so a 3D world is always mounted fresh for its own engine. */
  const [session, setSession] = useState(0);
  const [no3d, setNo3d] = useState(false);
  const areaRef = useRef<HTMLDivElement>(null);
  const worldReady = useWorld((s) => s.ready);

  // The scenario is pinned when the screen opens and only advances when the player presses
  // "Continue" — completing a scenario moves the story chapter forward immediately, and the
  // completion modal must stay on screen until then.
  const [scenarioId, setScenarioId] = useState(() => CHAPTER_MAP[chapter]?.scenario);

  useEffect(() => {
    if (!scenarioId) go(chapter === 'ending' ? 'ending' : 'dashboard');
  }, [scenarioId, chapter, go]);

  // Boot the engine and a renderer for the current scenario. Re-runs on retry / next chapter.
  useEffect(() => {
    if (!scenarioId) return;
    let cancelled = false;
    let resizer: ResizeObserver | null = null;
    const cfg = getScenario(scenarioId);
    const world = no3d ? null : worldFor(scenarioId, useSettings.getState().world3d);
    const eng: DisasterEngine = new DisasterEngine(cfg, world ? worldRules(world, () => eng.hazard) : {});
    setEngine(eng);
    setSpec(world);
    setSession((n) => n + 1);
    setLoading(!world);
    setAmbient(cfg.theme.ambient);
    const leave = () => {
      stopSpeaking();
      useRuntime.getState().set({ scenario: null, modal: null, subtitle: null, warning: null, prompt: null });
    };
    if (world) {
      resetWorld(spawnPoint(world, cfg.spawn), world.yaw);
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__lastone = { engine: eng, useGame, useRuntime };
      return leave;
    }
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
      // Phaser can miss size changes (device rotation, split view), leaving the player off-screen.
      resizer = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (width && height && game.isBooted) game.scale.resize(width, height);
      });
      resizer.observe(hostRef.current);
      // Dev-only hook for automated play-testing; stripped from production builds.
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__lastone = { engine: eng, game, useGame, useRuntime };
      setLoading(false);
    })();
    return () => {
      cancelled = true;
      resizer?.disconnect();
      gameRef.current?.destroy(true);
      gameRef.current = null;
      leave();
    };
    // graphics intentionally excluded: changing quality applies on next scenario load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, runId, no3d]);

  const togglePause = useCallback(() => {
    const m = useRuntime.getState().modal;
    if (m?.type === 'pause') useRuntime.getState().set({ modal: null });
    else if (!m) {
      setPauseTab('menu');
      useRuntime.getState().set({ modal: { type: 'pause' } });
    }
  }, []);

  // ---- 3D: mouse and movement keys, held while any panel is open
  useControls(areaRef, togglePause, false, !!spec);
  useEffect(() => {
    if (spec) useWorld.setState({ paused: modal !== null });
  }, [spec, modal]);
  // Talking to ORION needs the mouse, but the flood doesn't wait.
  useEffect(() => {
    if (!spec || !chatOpen) return;
    pointer.free = true;
    releaseKeys();
    releasePointer();
    return () => {
      pointer.free = false;
      pointer.capture();
    };
  }, [spec, chatOpen]);
  // Changing the graphics preset rebuilds the 3D canvas in place; the mission carries on.
  const worldKey = `${session}-${graphics}`;
  useEffect(() => () => useWorld.setState({ ready: false }), [worldKey]);

  const openOverlay = (type: 'inventory' | 'map') => useRuntime.getState().set({ modal: { type } });
  const closeOverlay = useCallback(() => useRuntime.getState().set({ modal: null }), []);

  // Interface keys. Movement and E / Space belong to the world renderer.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const typing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '');
      if (typing && e.key !== 'Tab' && e.key !== 'Escape') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const type = useRuntime.getState().modal?.type;

      if (e.key === 'Tab') {
        // In menus Tab moves focus as usual; during play and decisions it toggles ORION.
        if (!chatOpen && (type === 'pause' || type === 'inventory' || type === 'map')) return;
        e.preventDefault();
        if (!e.repeat) setChatOpen((o) => !o);
        return;
      }
      if (e.repeat) return;
      if (e.key === 'Escape') {
        if (chatOpen) setChatOpen(false);
        else if (type === 'map') closeOverlay();
        // The inventory and the settings panel close themselves.
        else if (type !== 'inventory' && !(type === 'pause' && pauseTab === 'settings')) togglePause();
        return;
      }
      // Physical keys, so the shortcuts also work with a Hindi keyboard layout.
      if (e.code === 'KeyI') {
        if (type === 'inventory') closeOverlay();
        else if (!type) openOverlay('inventory');
      } else if (e.code === 'KeyM') {
        if (type === 'map') closeOverlay();
        else if (!type) openOverlay('map');
      } else if (!type && /^(Digit|Numpad)[1-5]$/.test(e.code)) selectSlot(Number(e.code.slice(-1)) - 1);
      else if (!type && e.code === 'KeyF' && engine) activateSelectedSlot(engine);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [togglePause, closeOverlay, chatOpen, pauseTab, engine]);

  // ORION answers the moment the survivor reaches the core; a score sheet in between would break the spell.
  const meeting = modal?.type === 'complete' && scenarioId === 'facility';
  useEffect(() => {
    if (!meeting) return;
    const id = setTimeout(() => go('ending'), 1400);
    return () => clearTimeout(id);
  }, [meeting, go]);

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
      <div ref={hostRef} className={`absolute inset-0 ${spec ? 'hidden' : ''}`} />
      {spec && engine && (
        <WorldGuard
          key={session}
          fallback={
            <div role="alert" className="absolute inset-0 z-40 grid place-items-center bg-ink p-6 text-center">
              <div className="max-w-md">
                <p className="text-lg text-bone">{t('w3.missionFailed')}</p>
                <button
                  className="btn btn-primary mt-5"
                  autoFocus
                  onClick={() => {
                    engine.restoreCheckpoint();
                    setNo3d(true);
                  }}
                >
                  {t('w3.play2d')}
                </button>
              </div>
            </div>
          }
        >
          {/* Clicking the world means playing on: otherwise the chat would take the keys again when ORION answers. */}
          <div ref={areaRef} className="absolute inset-0 touch-none select-none" onPointerDown={() => setChatOpen(false)}>
            <Suspense fallback={null}>
              <MissionWorld key={worldKey} engine={engine} spec={spec} graphics={graphics} />
            </Suspense>
          </div>
          {!worldReady && (
            <Suspense fallback={<div className="absolute inset-0 z-40 bg-ink" />}>
              <WorldLoading />
            </Suspense>
          )}
        </WorldGuard>
      )}
      {loading && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-ink">
          <Loader2 className="animate-spin text-cyan" size={36} />
        </div>
      )}
      {spec && worldReady && scenarioId === 'crashsite' && <WakeUp key={`wake-${session}`} />}
      {spec && worldReady && !modal && !chatOpen && <MouseHint />}
      {engine && hasScenario && (
        <Hud
          key={runId}
          engine={engine}
          onChat={() => setChatOpen((o) => !o)}
          onPause={togglePause}
          onInventory={() => !modal && openOverlay('inventory')}
          onMap={() => !modal && openOverlay('map')}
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
      {engine && modal?.type === 'outcome' && <OutcomeModal engine={engine} outcome={modal.outcome} seconds={modal.seconds} />}
      {engine && modal?.type === 'log' && <LogModal engine={engine} logId={modal.logId} />}
      {engine && modal?.type === 'sign' && <SignModal engine={engine} />}
      {meeting && <motion.div className="absolute inset-0 z-40 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }} />}
      {modal?.type === 'complete' && !meeting && (
        <SurvivalReport report={modal.report} score={modal.score} last={!modal.nextScenario} onNext={nextChapter} onHome={toDashboard} />
      )}
      {modal?.type === 'fail' && <FailModal reason={modal.reason} onRetry={retry} onHome={() => { engine?.restoreCheckpoint(); void toDashboard(); }} />}

      {engine && modal?.type === 'inventory' && <InventoryScreen engine={engine} onClose={closeOverlay} />}
      {engine && modal?.type === 'map' && <MapOverlay engine={engine} onClose={closeOverlay} />}

      {modal?.type === 'pause' && pauseTab !== 'settings' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm">
          <div className="w-full max-w-sm" role="dialog" aria-modal="true" aria-label={t('game.paused')}>
            <h2 className="mb-5 font-display text-5xl font-bold text-bone">{t('game.paused')}</h2>
            <div className="grid gap-2">
              <button className="btn btn-primary !justify-start !py-3" onClick={togglePause} autoFocus>
                <Play size={16} /> {t('game.resume')}
              </button>
              <button className="btn !justify-start !py-3" onClick={() => openOverlay('inventory')}>
                <Backpack size={16} /> {t('inv.title')}
              </button>
              <button className="btn !justify-start !py-3" onClick={() => openOverlay('map')}>
                <MapIcon size={16} /> {t('hud.map')}
              </button>
              <button className="btn !justify-start !py-3" onClick={() => setPauseTab('settings')}>
                <SettingsIcon size={16} /> {t('set.title')}
              </button>
              <button className="btn !justify-start !py-3 text-left" onClick={() => { engine?.restoreCheckpoint(false); void toDashboard(); }}>
                <Home size={16} className="shrink-0" /> {t('game.exitToMenu')}
              </button>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-mute">{t(spec ? 'w3.controls' : 'game.controls')}</p>
          </div>
        </div>
      )}
      {modal?.type === 'pause' && pauseTab === 'settings' && <SettingsPanel onClose={() => setPauseTab('menu')} />}
    </div>
  );
}
