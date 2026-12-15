import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FILM_LENGTH, LINES, SHOTS, SLATES, SOUNDS, SPEAKER, rushAt, shotAt, type ShotId } from '../cinematic/script';
import { WorldGuard } from '../components/WorldGuard';
import { hasWebGL2 } from '../game/world3d/capability';
import { useT } from '../locales/i18n';
import { setAmbient, setRiver, sfx } from '../services/audio';
import { speak, stopSpeaking } from '../services/voice';
import { useGame } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { useUI } from '../store/uiStore';

// three.js stays out of the main download.
const IntroFilm = lazy(() => import('../cinematic/IntroFilm'));

/** Frames of the film itself, for devices that can't play it. */
const still = (id: ShotId) => `${import.meta.env.BASE_URL}cinematic/${id}.webp`;

/** The picture fades from black at the start, and cuts to black at the impact. */
function darkness(t: number) {
  const dark = SHOTS.find((s) => s.id === 'dark')!;
  const title = SHOTS.find((s) => s.id === 'title')!;
  if (t < 2.4) return 1 - t / 2.4;
  if (t >= dark.at && t < title.at) return 1;
  if (t >= title.at && t < title.at + 1.6) return 1 - (t - title.at) / 1.6;
  if (t > FILM_LENGTH - 1) return Math.min(1, t - FILM_LENGTH + 1);
  return 0;
}

const KEYS: [string, 'sprint' | 'look' | 'use' | 'move' | 'orion' | 'pack'][] = [['W A S D', 'move'], ['Mouse / ← →', 'look'], ['Shift', 'sprint'], ['E', 'use'], ['I', 'pack'], ['Tab', 'orion']];

export default function IntroCinematic() {
  const { t, p } = useT();
  const go = useUI((s) => s.go);
  const setChapter = useGame((s) => s.setChapter);
  const graphics = useSettings((s) => s.graphics);
  const subtitles = useSettings((s) => s.subtitles);
  const time = useRef(0);
  const curtain = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const [film, setFilm] = useState(() => hasWebGL2());
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState(true);
  /** Index of the line and slate on screen, and the current shot. Changes a few dozen times in the whole film. */
  const [now, setNow] = useState<{ line: number; slate: number; shot: ShotId }>({ line: -1, slate: -1, shot: 'homeward' });

  const finish = useCallback(() => {
    time.current = FILM_LENGTH;
    setDone(true);
    setRiver(null);
    stopSpeaking();
  }, []);
  const stills = useCallback(() => {
    setFilm(false);
    setReady(true);
  }, []);
  const started = ready || !film;

  useEffect(() => {
    setAmbient('space');
    return () => {
      setRiver(null);
      stopSpeaking();
    };
  }, []);

  // The film's clock. It only runs while the page is visible, so nothing is missed.
  useEffect(() => {
    if (!started || done) return;
    let raf = 0;
    let last = performance.now();
    let shown = '';
    const tick = (at: number) => {
      raf = requestAnimationFrame(tick);
      const before = time.current;
      const t1 = (time.current = before + Math.min(0.1, (at - last) / 1000));
      last = at;
      for (const s of SOUNDS) if (s.at > before && s.at <= t1) sfx(s.name);
      const rush = rushAt(t1);
      setRiver(rush > 0 ? rush : null);
      if (curtain.current) curtain.current.style.opacity = String(darkness(t1));
      const dark = SHOTS.find((s) => s.id === 'dark')!.at;
      if (flash.current) flash.current.style.opacity = String(t1 < dark - 0.5 || t1 > dark + 1.4 ? 0 : t1 < dark ? (t1 - dark + 0.5) * 2 : Math.exp(-(t1 - dark) * 4));
      const line = LINES.findIndex((l) => t1 >= l.at && t1 < l.until);
      const slate = SLATES.findIndex((l) => t1 >= l.at && t1 < l.until);
      const shot = shotAt(t1).id;
      const key = `${line}|${slate}|${shot}`;
      if (key !== shown) {
        shown = key;
        setNow({ line, slate, shot });
        if (line >= 0 && LINES[line].who === 'orion' && LINES[line].at > before - 0.2) speak(p(LINES[line].text));
      }
      if (t1 >= FILM_LENGTH) finish();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, done, finish, p]);

  useEffect(() => {
    const id = setTimeout(() => setHint(false), 6000);
    return () => clearTimeout(id);
  }, []);

  const begin = useCallback(() => {
    setChapter('prologue');
    go('game');
  }, [setChapter, go]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!['Enter', ' ', 'Escape'].includes(e.key) || e.repeat) return;
      e.preventDefault();
      if (done) {
        if (e.key !== 'Escape') begin();
      } else finish();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [done, begin, finish]);

  const line = LINES[now.line];
  const slate = SLATES[now.slate];
  const title = now.shot === 'title';

  return (
    <div className="relative h-full overflow-hidden bg-black select-none" onMouseMove={() => setHint(true)}>
      {!done &&
        (film ? (
          <WorldGuard fallback={<FailSoon onFail={stills} />}>
            <div className="absolute inset-0">
              <Suspense fallback={null}>
                <IntroFilm time={time} graphics={graphics} onReady={() => setReady(true)} onFail={stills} />
              </Suspense>
            </div>
          </WorldGuard>
        ) : (
          <AnimatePresence>
            <motion.img
              key={now.shot}
              src={still(now.shot === 'dark' ? 'title' : now.shot)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: now.shot === 'dark' ? 0 : 1, scale: 1.1 }}
              exit={{ opacity: 0 }}
              transition={{ opacity: { duration: 1 }, scale: { duration: 12, ease: 'linear' } }}
            />
          </AnimatePresence>
        ))}

      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_22vw_rgba(0,0,0,0.75)]" />
      <div ref={curtain} className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: 1 }} />
      <div ref={flash} className="pointer-events-none absolute inset-0 bg-[#ffe9cf]" style={{ opacity: 0 }} />
      {/* Cinema bars */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[9vh] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[9vh] bg-black" />

      <AnimatePresence>
        {!done && slate && (
          <motion.div
            key={`s${now.slate}`}
            className={slate.centre ? 'absolute inset-0 grid place-items-center px-6 text-center' : 'absolute bottom-[17vh] left-[6vw]'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div>
              <p className={slate.centre ? 'text-2xl text-bone/90 md:text-3xl' : 'font-display text-4xl font-semibold tracking-wide text-bone md:text-5xl'}>{p(slate.title)}</p>
              {slate.detail && <p className="mt-1 text-lg text-bone/70">{p(slate.detail)}</p>}
            </div>
          </motion.div>
        )}
        {!done && line && subtitles && (
          <motion.p
            key={`l${now.line}`}
            className="absolute inset-x-0 bottom-[11vh] mx-auto w-fit max-w-[min(46rem,88vw)] text-center text-xl leading-snug text-bone [text-shadow:0_1px_8px_#000,0_0_2px_#000] md:text-2xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <span className={`mr-2.5 font-display font-semibold ${line.who === 'orion' ? 'text-cyan' : 'text-bone/60'}`}>{p(SPEAKER[line.who])}</span>
            {p(line.text)}
          </motion.p>
        )}
        {title && !done && (
          <motion.div key="title" className="absolute inset-0 grid place-items-center text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.8, delay: 0.5 }}>
            <div>
              <h1 className="font-display text-7xl leading-none font-bold text-bone md:text-9xl">LAST ONE</h1>
              <p className="mt-3 font-display text-2xl text-bone/75 md:text-3xl">{t('app.subtitle')}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!done && (
        <button className={`absolute right-[4vw] bottom-[2.6vh] font-display text-lg text-bone/70 transition-opacity duration-700 hover:text-bone ${hint ? 'opacity-100' : 'opacity-0'}`} onClick={finish}>
          {t('intro.skip')} <span className="key ml-1.5">Esc</span>
        </button>
      )}

      {done && (
        <motion.div className="absolute inset-0 grid place-items-center bg-black px-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }}>
          <div className="w-full max-w-2xl">
            <p className="font-display text-xl text-bone/60">{t('intro.where')}</p>
            <h2 className="mt-1 font-display text-5xl font-bold text-bone md:text-6xl">{t('intro.wakeTitle')}</h2>
            <ul className="mt-9 grid grid-cols-2 gap-x-10 gap-y-3 text-lg text-bone/80 sm:grid-cols-3">
              {KEYS.map(([k, id]) => (
                <li key={k} className="flex items-baseline gap-2.5">
                  <span className="key shrink-0">{k}</span> {t(`intro.key.${id}`)}
                </li>
              ))}
            </ul>
            <button className="mt-11 border-b-2 border-accent pb-1 font-display text-3xl font-semibold text-accent transition-colors hover:border-bone hover:text-bone" onClick={begin} autoFocus>
              {t('intro.begin')}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/** Rendered when the 3D film crashes: switches to the stills on the next tick. */
function FailSoon({ onFail }: { onFail: () => void }) {
  useEffect(onFail, [onFail]);
  return null;
}
