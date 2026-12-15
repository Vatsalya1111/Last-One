import { useEffect, useRef, useState } from 'react';
import { Check, Home, Play, RotateCcw } from 'lucide-react';
import { WorldGuard } from '../components/WorldGuard';
import WorldLoading from '../components/WorldLoading';
import TestStreet from '../game/world3d/TestStreet';
import { hasWebGL2 } from '../game/world3d/capability';
import { CRATES, SPAWN } from '../game/world3d/level';
import { resetWorld, useWorld } from '../game/world3d/state';
import { useControls } from '../game/world3d/useControls';
import { useGame } from '../store/gameStore';
import { useSettings, type Graphics } from '../store/settingsStore';
import { useUI } from '../store/uiStore';
import { useT } from '../locales/i18n';
import { setAmbient } from '../services/audio';

function Failed() {
  const { t } = useT();
  const go = useUI((s) => s.go);
  return (
    <div role="alert" className="grid h-full place-items-center bg-ink p-6 text-center">
      <div className="max-w-md">
        <h1 className="font-display text-4xl font-bold text-bone">{t('w3.failed')}</h1>
        <p className="mt-3 text-bone/80">{t('w3.failedText')}</p>
        <button className="btn btn-primary mt-6" onClick={() => go('dashboard')} autoFocus>
          {t('w3.exit')}
        </button>
      </div>
    </div>
  );
}

function Tasks() {
  const { t } = useT();
  const tasks = useWorld((s) => s.tasks);
  const searched = useWorld((s) => s.searched.length);
  const rows: [boolean, string][] = [
    [tasks.sprint, t('w3.task.sprint')],
    [tasks.jump, t('w3.task.jump')],
    [tasks.crouch, t('w3.task.crouch')],
    [tasks.roof, t('w3.task.roof')],
    [searched === CRATES.length, t('w3.task.crates', { n: searched, total: CRATES.length })],
  ];
  return (
    <section className="on-world absolute top-4 left-4 max-w-72 border-l-2 border-accent pl-3 md:top-6 md:left-6">
      <h1 className="font-display text-xl leading-tight font-bold text-bone">{t('w3.tasks')}</h1>
      <ul className="mt-1 space-y-0.5 text-sm">
        {rows.map(([done, label]) => (
          <li key={label} className={`flex items-start gap-1.5 ${done ? 'text-bone/60' : 'text-bone'}`}>
            <Check size={14} className={`mt-0.5 shrink-0 text-accent ${done ? '' : 'invisible'}`} aria-hidden={!done} />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Status() {
  const { t } = useT();
  const { fps, dpr, stamina, exhausted, near, paused } = useWorld();
  return (
    <>
      <p className="on-world absolute top-4 right-4 text-sm text-bone/80 tabular-nums md:top-6 md:right-6">{t('w3.fps', { fps, scale: Math.round(dpr * 100) })}</p>
      {(stamina < 100 || exhausted) && (
        <div className="absolute bottom-6 left-1/2 w-56 -translate-x-1/2">
          {exhausted && <p className="on-world mb-1 text-center text-sm text-danger">{t('w3.breath')}</p>}
          <div className="h-1 bg-black/60" role="meter" aria-label={t('hud.stamina')} aria-valuenow={stamina} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full ${exhausted ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${stamina}%` }} />
          </div>
        </div>
      )}
      {near && !paused && (
        <p className="hud-panel absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-2 px-3 py-2 text-bone">
          <span className="key">E</span>
          {t('w3.search')}
        </p>
      )}
    </>
  );
}

function Menu({ started, onPlay }: { started: boolean; onPlay: () => void }) {
  const { t } = useT();
  const go = useUI((s) => s.go);
  const graphics = useSettings((s) => s.graphics);
  const setSettings = useSettings((s) => s.set);
  const controls: [string, string][] = [
    ['WASD', t('w3.move')],
    [t('w3.mouse'), t('w3.look')],
    [t('w3.wheel'), t('w3.zoom')],
    ['Shift', t('w3.sprint')],
    ['Space', t('w3.jump')],
    ['C', t('w3.crouch')],
    ['X', t('w3.walk')],
    ['E', t('w3.search')],
    ['Esc', t('w3.pause')],
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label={t('w3.title')} className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-ink/70 p-5">
      <div className="w-full max-w-xl">
        <h1 className="font-display text-5xl leading-none font-bold text-bone">{t('w3.title')}</h1>
        <p className="mt-2 text-bone/80">{t('w3.about')}</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
          {controls.map(([k, label]) => (
            <div key={k} className="flex items-center gap-2">
              <dt className="key !h-auto !w-auto px-1.5">{k}</dt>
              <dd className="text-sm text-bone">{label}</dd>
            </div>
          ))}
        </dl>
        <fieldset className="mt-6 flex flex-wrap items-center gap-2">
          <legend className="mb-1.5 text-sm text-bone/75">{t('set.graphics')}</legend>
          {(['low', 'medium', 'high'] as Graphics[]).map((g) => (
            <button key={g} className={`btn ${graphics === g ? 'btn-primary' : ''}`} aria-pressed={graphics === g} onClick={() => setSettings({ graphics: g })}>
              {t(`set.graphics.${g}`)}
            </button>
          ))}
        </fieldset>
        <div className="mt-7 flex flex-wrap gap-3">
          <button className="btn btn-primary" onClick={onPlay} autoFocus>
            <Play size={16} /> {t(started ? 'w3.resume' : 'w3.start')}
          </button>
          {started && (
            <button
              className="btn"
              onClick={() => {
                resetWorld(SPAWN);
                window.dispatchEvent(new Event('world3d:restart'));
              }}
            >
              <RotateCcw size={16} /> {t('w3.restart')}
            </button>
          )}
          <button className="btn" onClick={() => go('dashboard')}>
            <Home size={16} /> {t('w3.exit')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Phase 2 prototype: the third-person controller in a test street. Separate from the story and its save. */
export default function World3DScreen() {
  const area = useRef<HTMLDivElement>(null);
  const character = useGame((s) => s.character);
  const graphics = useSettings((s) => s.graphics);
  const ready = useWorld((s) => s.ready);
  const paused = useWorld((s) => s.paused);
  const [started, setStarted] = useState(false);
  const [run, setRun] = useState(0);
  const [supported] = useState(hasWebGL2);

  // A clean street on every visit, waiting behind the menu.
  useState(() => {
    resetWorld(SPAWN);
    useWorld.setState({ paused: true });
  });
  useEffect(() => {
    setAmbient('rain');
    const restart = () => setRun((n) => n + 1);
    window.addEventListener('world3d:restart', restart);
    return () => window.removeEventListener('world3d:restart', restart);
  }, []);
  // Changing the preset rebuilds the canvas (antialiasing can't change on a live one); the position is kept.
  const key = `${graphics}-${run}`;
  useEffect(() => () => useWorld.setState({ ready: false }), [key]);
  useControls(area, () => useWorld.setState((s) => ({ paused: !s.paused })));

  if (!supported) return <Failed />;
  return (
    <WorldGuard fallback={<Failed />}>
      <div ref={area} className="relative h-full touch-none overflow-hidden bg-ink select-none">
        <TestStreet key={key} graphics={graphics} character={character} />
        <div className="pointer-events-none absolute inset-0">
          <Tasks />
          <Status />
        </div>
        {!ready && <WorldLoading />}
        {ready && paused && (
          <Menu
            started={started}
            onPlay={() => {
              setStarted(true);
              useWorld.setState({ paused: false });
              void Promise.resolve(area.current?.requestPointerLock()).catch(() => undefined);
            }}
          />
        )}
      </div>
    </WorldGuard>
  );
}
