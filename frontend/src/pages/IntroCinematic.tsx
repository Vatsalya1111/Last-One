import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SkipForward, Gamepad2 } from 'lucide-react';
import Typewriter from '../components/Typewriter';
import { useT } from '../locales/i18n';
import type { L } from '../locales/i18n';
import { useUI } from '../store/uiStore';
import { useGame } from '../store/gameStore';
import { sfx, setAmbient } from '../services/audio';
import { speak } from '../services/voice';

type Visual = 'space' | 'comet' | 'static' | 'alarm' | 'crash' | 'wake' | 'orion';

const SCENES: { visual: Visual; text: L; sound?: Parameters<typeof sfx>[0] }[] = [
  {
    visual: 'space',
    text: {
      en: 'Year 2049. The research vessel AURORA-7 is returning from a 212-day comet observation mission. Six crew. One onboard intelligence: ORION.',
      hi: 'वर्ष 2049। अनुसंधान यान AURORA-7, 212 दिन के धूमकेतु अवलोकन मिशन से लौट रहा है। छह क्रू सदस्य। एक ऑनबोर्ड बुद्धिमत्ता: ORION।',
    },
  },
  {
    visual: 'comet',
    text: {
      en: 'A fragment breaks from the comet\'s nucleus. Designation KX-4. ORION calculates it poses "no statistical threat" to Earth.',
      hi: 'धूमकेतु के केंद्र से एक टुकड़ा टूटता है। नाम KX-4। ORION गणना करता है कि इससे पृथ्वी को "कोई सांख्यिकीय ख़तरा नहीं"।',
    },
    sound: 'whoosh',
  },
  {
    visual: 'static',
    text: {
      en: '03:11 — Impact. 03:12 — every ground station on Earth falls silent at the same moment.',
      hi: '03:11 — टक्कर। 03:12 — पृथ्वी का हर ग्राउंड स्टेशन एक ही पल में ख़ामोश हो जाता है।',
    },
    sound: 'alarm',
  },
  {
    visual: 'alarm',
    text: {
      en: 'HULL BREACH. NAVIGATION OVERRIDE REJECTED. ORION HAS ASSUMED CONTROL OF THE DESCENT.',
      hi: 'ढाँचा टूटा। नेविगेशन ओवरराइड अस्वीकृत। ORION ने उतरने का नियंत्रण ले लिया है।',
    },
    sound: 'alarm',
  },
  { visual: 'crash', text: { en: 'Impact.', hi: 'टक्कर।' }, sound: 'quake' },
  { visual: 'wake', text: { en: '...Silence. Smoke. Cold. You open your eyes.', hi: '...सन्नाटा। धुआँ। ठंड। आप आँखें खोलते हैं।' } },
  { visual: 'orion', text: { en: 'Survivor detected. Emergency protocol activated.', hi: 'उत्तरजीवी का पता चला। आपातकालीन प्रोटोकॉल सक्रिय।' }, sound: 'orion' },
  {
    visual: 'orion',
    text: {
      en: 'Your spacecraft has crashed. I am unable to establish communication with the remaining crew.',
      hi: 'आपका अंतरिक्ष यान दुर्घटनाग्रस्त हो गया है। मैं बाकी क्रू से संपर्क स्थापित नहीं कर पा रहा।',
    },
    sound: 'orion',
  },
  { visual: 'orion', text: { en: 'Stay calm. We need to assess your surroundings.', hi: 'शांत रहें। हमें आपके आसपास का आकलन करना होगा।' }, sound: 'orion' },
];

function Stars() {
  return (
    <div className="absolute inset-0">
      {Array.from({ length: 120 }).map((_, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, width: (i % 3) + 1, height: (i % 3) + 1, opacity: 0.2 + ((i * 7) % 10) / 14 }}
        />
      ))}
    </div>
  );
}

function SceneVisual({ v }: { v: Visual }) {
  switch (v) {
    case 'space':
      return (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_120%,#0f3b5e_0%,#02040a_60%)]">
          <Stars />
          <div className="absolute right-[-10%] bottom-[-45%] h-[90vh] w-[90vh] rounded-full bg-[radial-gradient(circle_at_30%_30%,#3b82f6,#0b2545_60%,#020617)] shadow-[0_0_120px_20px_rgba(59,130,246,0.25)]" />
          <motion.svg className="absolute top-[35%] left-0 w-56" viewBox="0 0 200 60" initial={{ x: '-20vw' }} animate={{ x: '60vw' }} transition={{ duration: 14, ease: 'linear' }}>
            <path d="M10 30 L60 18 L160 22 L190 30 L160 38 L60 42 Z" fill="#cbd5e1" />
            <path d="M60 18 L80 4 L100 20 Z M60 42 L80 56 L100 40 Z" fill="#64748b" />
            <circle cx="170" cy="30" r="4" fill="#22d3ee" />
            <path d="M10 26 L-20 30 L10 34 Z" fill="#f97316" />
          </motion.svg>
        </div>
      );
    case 'comet':
      return (
        <div className="absolute inset-0 bg-[#02040a]">
          <Stars />
          <div className="absolute right-[5%] bottom-[-35%] h-[80vh] w-[80vh] rounded-full bg-[radial-gradient(circle_at_30%_30%,#3b82f6,#0b2545_60%,#020617)]" />
          <motion.div
            className="absolute h-3 w-3 rounded-full bg-orange-200 shadow-[0_0_30px_10px_#f97316]"
            initial={{ left: '5%', top: '5%' }}
            animate={{ left: '70%', top: '62%' }}
            transition={{ duration: 7, ease: 'easeIn' }}
          >
            <div className="absolute top-1/2 right-1 h-1 w-64 origin-right -translate-y-1/2 rotate-[37deg] bg-gradient-to-l from-orange-300 to-transparent" />
          </motion.div>
        </div>
      );
    case 'static':
      return (
        <div className="absolute inset-0 bg-black">
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(0deg,#fff 0 1px,transparent 1px 3px)', animation: 'flicker 0.3s infinite' }} />
          <div className="absolute inset-0 grid place-items-center font-display text-6xl tracking-[0.3em] text-white/10">NO SIGNAL</div>
        </div>
      );
    case 'alarm':
      return <motion.div className="absolute inset-0 bg-red-900" animate={{ opacity: [0.15, 0.6, 0.15] }} transition={{ repeat: Infinity, duration: 0.9 }} />;
    case 'crash':
      return (
        <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.6 }}>
          <div className="absolute inset-0 shake bg-orange-700/40" />
        </motion.div>
      );
    case 'wake':
      return <motion.div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#1f2a33,#000_70%)]" initial={{ filter: 'blur(30px)', opacity: 0 }} animate={{ filter: 'blur(0px)', opacity: 1 }} transition={{ duration: 3 }} />;
    case 'orion':
      return (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#062430,#000_70%)]">
          <motion.div className="h-40 w-40 rounded-full border-2 border-cyan shadow-[0_0_60px_#22d3ee]" animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }} transition={{ repeat: Infinity, duration: 2.4 }}>
            <div className="m-auto mt-[60px] h-4 w-4 rounded-full bg-cyan shadow-[0_0_20px_#22d3ee]" />
          </motion.div>
        </div>
      );
  }
}

export default function IntroCinematic() {
  const { t, p } = useT();
  const go = useUI((s) => s.go);
  const setChapter = useGame((s) => s.setChapter);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(false);
  const [controls, setControls] = useState(false);
  const scene = SCENES[i];

  useEffect(() => {
    setAmbient('space');
  }, []);

  useEffect(() => {
    if (!scene) return;
    setTyped(false);
    if (scene.sound) sfx(scene.sound);
    if (scene.visual === 'orion') speak(p(scene.text));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  const next = useCallback(() => {
    if (controls) return;
    if (i + 1 >= SCENES.length) setControls(true);
    else setI(i + 1);
  }, [i, controls]);

  useEffect(() => {
    if (!typed) return;
    const id = setTimeout(next, 2200);
    return () => clearTimeout(id);
  }, [typed, next]);

  // Keyboard: Space / Enter / → finish the line, then advance.
  useEffect(() => {
    if (controls) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (typed) next();
        else setTyped(true);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [typed, next, controls]);

  const begin = () => {
    setChapter('prologue');
    sfx('success');
    go('game');
  };

  return (
    <div className="relative h-full cursor-pointer overflow-hidden bg-black scanlines" onClick={() => (typed ? next() : setTyped(true))}>
      <AnimatePresence mode="wait">
        <motion.div key={controls ? 'controls' : i} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
          {!controls && <SceneVisual v={scene.visual} />}
        </motion.div>
      </AnimatePresence>

      {!controls && (
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black via-black/80 to-transparent px-6 pt-24 pb-12">
          <div className="mx-auto max-w-3xl">
            {scene.visual === 'orion' && <p className="mb-2 font-display text-xs tracking-[0.4em] text-cyan">ORION</p>}
            {typed ? (
              <p className={`text-xl leading-relaxed md:text-2xl ${scene.visual === 'orion' ? 'text-cyan-100' : scene.visual === 'alarm' ? 'font-display text-red-300' : 'text-slate-100'}`}>{p(scene.text)}</p>
            ) : (
              <Typewriter
                key={i}
                text={p(scene.text)}
                onDone={() => setTyped(true)}
                className={`text-xl leading-relaxed md:text-2xl ${scene.visual === 'orion' ? 'text-cyan-100' : scene.visual === 'alarm' ? 'font-display text-red-300' : 'text-slate-100'}`}
              />
            )}
          </div>
        </div>
      )}

      {controls && (
        <div className="absolute inset-0 z-10 grid place-items-center p-4" onClick={(e) => e.stopPropagation()}>
          <motion.div className="glass hud-corner w-full max-w-lg cursor-default rounded-lg p-6" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <h2 className="mb-4 flex items-center gap-2 font-display text-sm tracking-[0.25em] text-cyan uppercase">
              <Gamepad2 size={18} /> {t('intro.controlsTitle')}
            </h2>
            <ul className="space-y-3 text-slate-200">
              {(['intro.c1', 'intro.c2', 'intro.c3', 'intro.c4'] as const).map((k, idx) => (
                <li key={k} className="flex gap-3">
                  <span className="font-display text-cyan">{idx + 1}</span>
                  {t(k)}
                </li>
              ))}
            </ul>
            <button className="btn btn-primary mt-6 w-full !py-3" onClick={begin} autoFocus>
              {t('intro.begin')}
            </button>
          </motion.div>
        </div>
      )}

      {!controls && (
        <button
          className="btn absolute top-4 right-4 z-20"
          onClick={(e) => {
            e.stopPropagation();
            setControls(true);
          }}
        >
          <SkipForward size={16} /> {t('intro.skip')}
        </button>
      )}
    </div>
  );
}
