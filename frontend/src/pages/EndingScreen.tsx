import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, Loader2, Lock, RotateCcw } from 'lucide-react';
import type { Scene } from '../cinematic/Finale';
import { WorldGuard } from '../components/WorldGuard';
import { MESSAGE, choices, lies, opening, questions, saved, type Beat, type Choice, type Ending, type Question } from '../game/orion/finale';
import { can3D } from '../game/world3d/capability';
import { useT } from '../locales/i18n';
import { setAmbient, setDread, sfx } from '../services/audio';
import { flushSave } from '../services/saveService';
import { speak, stopSpeaking } from '../services/voice';
import { useGame } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { useUI } from '../store/uiStore';

// three.js stays out of the main download.
const Finale = lazy(() => import('../cinematic/Finale'));

type Step = 'beats' | 'ask' | 'choice' | 'title';

/** Seconds a line needs to be read. */
const readingTime = (text: string) => 1.6 + text.length * 0.058;

export default function EndingScreen() {
  const { t, p } = useT();
  const go = useUI((s) => s.go);
  const character = useGame((s) => s.character);
  const setEnding = useGame((s) => s.setEnding);
  const graphics = useSettings((s) => s.graphics);
  const wants3d = useSettings((s) => s.world3d);
  // The story so far, as it was when the player walked in.
  const [story] = useState(() => useGame.getState().progress);
  const [ending, setChosen] = useState<Ending | null>(story.ending ?? null);
  const [film, setFilm] = useState(() => wants3d && can3D());
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<Step>(story.ending ? 'title' : 'beats');
  const [beats, setBeats] = useState<Beat[]>(() => opening(story));
  const [i, setI] = useState(0);
  const [then, setThen] = useState<Step>('ask');
  const [asked, setAsked] = useState<string[]>([]);
  const list = useMemo(() => questions(story), [story]);
  const ways = useMemo(() => choices(story), [story]);
  const scene = useRef<Scene>({ beat: null, n: 0, speaking: null, word: null });
  const flash = useRef<HTMLDivElement>(null);
  const started = step !== 'beats' || ready || !film;
  const beat = step === 'beats' ? beats[i] : null;
  const ruined = ending === 'destroy' && (step === 'title' || beats.slice(0, i + 1).some((b) => b.fall));

  useEffect(() => {
    setAmbient(ruined ? 'none' : 'hum');
  }, [ruined]);
  useEffect(
    () => () => {
      stopSpeaking();
      setDread(null);
    },
    [],
  );

  const next = useCallback(() => {
    stopSpeaking();
    scene.current.speaking = scene.current.word = null;
    if (i < beats.length - 1) setI(i + 1);
    else setStep(then);
  }, [i, beats, then]);

  // One line: picture, sound, voice, and on to the next when it has been said and could be read.
  useEffect(() => {
    if (!beat || !started) return;
    const s = scene.current;
    s.beat = beat;
    s.n++;
    if (beat.sound) sfx(beat.sound);
    if (beat.fall && flash.current) flash.current.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
    const text = p(beat.text);
    const read = readingTime(text) * 1000;
    const from = performance.now();
    let timer = 0;
    const after = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(next, Math.max(ms, read - (performance.now() - from)));
    };
    const silent = () => (s.speaking = s.word = null);
    if (beat.who !== 'orion') {
      silent();
      after(read);
      return () => clearTimeout(timer);
    }
    // Without a voice the mouth still moves for about as long as the line would take to say.
    const mute = window.setTimeout(silent, read * 0.72);
    s.speaking = from;
    s.word = null;
    after(read);
    const spoken = speak(text, {
      menace: true,
      onStart: () => {
        clearTimeout(mute);
        s.speaking = performance.now();
        // In case the browser never reports the end
        after(read * 3);
      },
      onWord: () => (s.word = performance.now()),
      onEnd: () => {
        silent();
        after(900);
      },
    });
    if (!spoken) after(read);
    return () => {
      clearTimeout(timer);
      clearTimeout(mute);
    };
  }, [beat, started, next, p]);

  // It waits for an answer.
  useEffect(() => {
    if (step !== 'ask' && step !== 'choice') return;
    const s = scene.current;
    s.speaking = s.word = null;
    s.beat = { who: 'narrator', text: MESSAGE, shot: 'listen', form: 1, power: 0.9, rage: step === 'choice' ? 0.12 : 0 };
    s.n++;
  }, [step]);

  const play = useCallback((more: Beat[], to: Step) => {
    setBeats(more);
    setI(0);
    setThen(to);
    setStep('beats');
  }, []);
  const ask = useCallback(
    (q: Question) => {
      if (q.locked || asked.includes(q.id)) return;
      sfx('click');
      setAsked((a) => [...a, q.id]);
      play([{ who: 'you', shot: 'you', text: q.ask }, ...q.answer], 'ask');
    },
    [asked, play],
  );
  const decide = useCallback(
    (c: Choice) => {
      if (c.locked) return;
      sfx('click');
      setChosen(c.id);
      setEnding(c.id);
      void flushSave();
      play(c.beats, 'title');
    },
    [play, setEnding],
  );
  const again = () => {
    setChosen(null);
    setAsked([]);
    play(opening(story), 'ask');
  };
  const left = list.filter((q) => !asked.includes(q.id));
  const toChoice = useCallback(() => {
    sfx('alarm');
    setStep('choice');
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const n = Number(e.key) - 1;
      if (step === 'beats' && started && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) {
        e.preventDefault();
        if (e.key === 'Escape') {
          stopSpeaking();
          scene.current.speaking = null;
          // The picture has to end up where the skipped lines would have left it.
          const rest = beats.slice(i);
          scene.current = { ...scene.current, n: scene.current.n + 1, beat: rest.reduce((a, b) => ({ ...a, ...b }), rest[0]) };
          setStep(then);
        } else next();
      } else if (step === 'ask' && list[n]) ask(list[n]);
      else if (step === 'ask' && e.key === 'Enter' && asked.length && document.activeElement === document.body) toChoice();
      else if (step === 'choice' && ways[n]) decide(ways[n]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [step, started, next, ask, decide, toChoice, list, ways, asked, then, beats, i]);

  const onReady = useCallback(() => setReady(true), []);
  const onFail = useCallback(() => setFilm(false), []);
  const { told, believed } = lies(story);
  const option = 'group flex w-full items-start gap-3.5 border border-white/15 bg-black/60 px-4 py-3 text-left transition-colors hover:border-blood hover:bg-blood/10 focus-visible:border-blood disabled:opacity-45 disabled:hover:border-white/15 disabled:hover:bg-black/60';

  return (
    <div className="relative h-full overflow-hidden bg-black select-none" onClick={() => step === 'beats' && started && next()}>
      {film ? (
        <WorldGuard fallback={<FailSoon onFail={onFail} />}>
          <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: !started ? 0 : step === 'title' ? 0.22 : 1 }} transition={{ duration: step === 'title' ? 2.5 : 2 }}>
            <Suspense fallback={null}>
              <Finale scene={scene} graphics={graphics} character={character} onReady={onReady} onFail={onFail} />
            </Suspense>
          </motion.div>
        </WorldGuard>
      ) : (
        <Eye scene={scene} dead={ruined} calm={ending === 'reprogram'} />
      )}
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24vw_rgba(0,0,0,0.85)]" />
      <div ref={flash} className="pointer-events-none absolute inset-0 bg-[#ffd9cc] opacity-0" />
      {!started && <Loader2 className="absolute inset-0 m-auto animate-spin text-blood" size={34} aria-label={t('common.loading')} />}
      {step === 'beats' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[8vh] bg-black" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[8vh] bg-black" />
        </>
      )}

      <AnimatePresence>
        {beat && started && (
          <motion.p
            key={`${i}${beat.text.en}`}
            className={`absolute inset-x-0 bottom-[12vh] mx-auto w-fit max-w-[min(50rem,90vw)] text-center leading-snug [text-shadow:0_2px_10px_#000,0_0_3px_#000] ${beat.who === 'orion' ? 'font-display text-3xl font-medium tracking-wide text-[#ffd8d0] md:text-4xl' : beat.who === 'you' ? 'text-2xl text-bone' : 'text-2xl text-bone/85 italic'}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            {beat.who !== 'narrator' && <span className={`mb-1 block font-display text-lg font-semibold tracking-normal ${beat.who === 'orion' ? (ending === 'reprogram' && i > 2 ? 'text-cyan' : 'text-blood') : 'text-accent'}`}>{beat.who === 'orion' ? 'ORION' : character.name}</span>}
            {p(beat.text)}
          </motion.p>
        )}

        {step === 'ask' && (
          <motion.div key="ask" role="dialog" aria-label={t('end.ask')} className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-4 pt-24 pb-8 md:px-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="mx-auto max-w-3xl">
              <h2 className="mb-4 font-display text-4xl font-bold text-bone">{asked.length ? t('end.askMore') : t('end.ask')}</h2>
              <div className="space-y-2">
                {list.map((q, n) => (
                  <button key={q.id} className={option} disabled={!!q.locked || asked.includes(q.id)} onClick={() => ask(q)}>
                    <span className="key mt-0.5 shrink-0">{n + 1}</span>
                    <span>
                      <span className="text-lg leading-snug font-semibold text-bone">{p(q.ask)}</span>
                      {q.locked && (
                        <span className="mt-0.5 flex items-center gap-1.5 text-sm text-accent">
                          <Lock size={12} /> {p(q.locked)}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
              {asked.length > 0 && (
                <button className="mt-5 border-b-2 border-blood pb-1 font-display text-2xl font-semibold text-danger hover:border-bone hover:text-bone" onClick={toChoice}>
                  {left.some((q) => !q.locked) ? t('end.enough') : t('end.decide')}
                </button>
              )}
            </div>
          </motion.div>
        )}

        {step === 'choice' && (
          <motion.div key="choice" role="dialog" aria-label={t('end.question')} className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent px-4 pt-28 pb-10 md:px-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            <div className="mx-auto max-w-6xl">
              <h2 className="mb-5 font-display text-4xl font-bold text-bone md:text-5xl">{t('end.question')}</h2>
              <div className="grid gap-3 md:grid-cols-3">
                {ways.map((c, n) => (
                  <button key={c.id} className={option} disabled={!!c.locked} onClick={() => decide(c)}>
                    <span className="key mt-1 shrink-0">{n + 1}</span>
                    <span>
                      <span className="block font-display text-2xl leading-tight font-semibold text-bone">{p(c.title)}</span>
                      <span className="mt-1 block leading-snug text-bone/75">{p(c.detail)}</span>
                      {c.locked && (
                        <span className="mt-1.5 flex items-start gap-1.5 text-sm text-accent">
                          <Lock size={12} className="mt-1 shrink-0" /> {p(c.locked)}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {step === 'title' && ending && (
          <motion.div key="title" className="absolute inset-0 grid place-items-center overflow-y-auto px-6 py-10 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.8 }}>
            <div className="max-w-3xl">
              <p className={`font-display text-2xl font-semibold ${ending === 'reprogram' ? 'text-cyan' : ending === 'trust' ? 'text-blood' : 'text-accent'}`}>{t(`end.${ending}`)}</p>
              <h1 className="mt-2 font-display text-7xl leading-none font-bold text-bone md:text-9xl">LAST ONE</h1>
              <motion.p className="mx-auto mt-8 max-w-2xl text-xl leading-relaxed text-bone/90 md:text-2xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6, duration: 1.6 }}>
                {p(MESSAGE)}
              </motion.p>
              <motion.dl className="mx-auto mt-10 grid w-fit grid-cols-3 gap-x-10 text-bone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3, duration: 1 }}>
                {([['end.saved', `${saved(story)}/2`], ['end.lies', String(told)], ['end.believed', String(believed)]] as const).map(([k, v]) => (
                  <div key={k} className="flex flex-col-reverse">
                    <dt className="text-bone/65">{t(k)}</dt>
                    <dd className="font-display text-4xl font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </motion.dl>
              <motion.div className="mt-10 flex flex-wrap justify-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.6 }}>
                <button className="btn btn-primary" onClick={() => go('dashboard')}>
                  <Home size={16} /> {t('end.again')}
                </button>
                <button className="btn" onClick={again}>
                  <RotateCcw size={16} /> {t('end.replay')}
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {step === 'beats' && started && (
        <p className="pointer-events-none absolute right-[4vw] bottom-[2vh] font-display text-lg text-bone/55">
          {t('common.continue')} <span className="key ml-1">Enter</span> <span className="ml-4">{t('intro.skip')}</span> <span className="key ml-1">Esc</span>
        </p>
      )}
    </div>
  );
}

/** ORION without 3D: a burning eye that widens as it speaks. */
function Eye({ scene, dead, calm }: { scene: React.RefObject<Scene>; dead: boolean; calm: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const { speaking } = scene.current;
      const open = speaking === null ? 0.03 * Math.sin(now / 900) : 0.1 + 0.12 * Math.abs(Math.sin((now - speaking) / 110));
      if (ref.current) ref.current.style.transform = `translate(-50%,-50%) scale(${1 + open})`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scene]);
  return (
    <div className={`absolute inset-0 transition-opacity duration-1000 ${dead ? 'opacity-0' : ''}`}>
      <div ref={ref} className="absolute top-[38%] left-1/2 h-[46vmin] w-[46vmin] rounded-full" style={{ background: calm ? 'radial-gradient(circle,#e6fbff 0%,#3aa7c0 14%,#0b2c36 36%,transparent 70%)' : 'radial-gradient(circle,#1a0302 0%,#1a0302 5%,#ff3a1e 8%,#8c130a 26%,#2a0503 44%,transparent 70%)' }} />
    </div>
  );
}

/** Rendered when the 3D scene crashes: switches to the plain picture on the next tick. */
function FailSoon({ onFail }: { onFail: () => void }) {
  useEffect(onFail, [onFail]);
  return null;
}
