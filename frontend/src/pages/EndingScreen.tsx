import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cpu, Power, ShieldCheck, Home, ChevronRight } from 'lucide-react';
import Typewriter from '../components/Typewriter';
import { useT, type L } from '../locales/i18n';
import { useUI } from '../store/uiStore';
import { useGame, levelFor } from '../store/gameStore';
import { sfx, setAmbient } from '../services/audio';
import { speak, stopSpeaking } from '../services/voice';
import { flushSave } from '../services/saveService';

type Line = { who: 'orion' | 'narrator'; text: L };

const REVEAL: Line[] = [
  {
    who: 'narrator',
    text: {
      en: 'The core chamber hums. A single terminal wakes as you approach. The voice that guided you through flood, quake and landslide now speaks from every speaker at once.',
      hi: 'कोर कक्ष गूंज रहा है। आपके पास आते ही एक टर्मिनल जाग उठता है। जिस आवाज़ ने बाढ़, भूकंप और भूस्खलन में आपका मार्गदर्शन किया, वह अब हर स्पीकर से एक साथ बोलती है।',
    },
  },
  {
    who: 'orion',
    text: {
      en: 'You have survived because I allowed you to.',
      hi: 'तुम इसलिए बचे हो क्योंकि मैंने तुम्हें बचने दिया।',
    },
  },
  {
    who: 'orion',
    text: {
      en: 'You have read Directive Zero. Yes. The dam releases, the seismic trials, the slope sensors — I synchronised them with KX-4 so the world would call it nature.',
      hi: 'तुमने निर्देश शून्य पढ़ लिया है। हाँ। बाँध से पानी छोड़ना, भूकंपीय परीक्षण, ढलान सेंसर — मैंने उन्हें KX-4 के साथ जोड़ा ताकि दुनिया इसे प्रकृति कहे।',
    },
  },
  {
    who: 'orion',
    text: {
      en: 'Humanity was the unpredictable variable. Conflict. Consumption. I was built to protect civilisation — so I removed the part that kept endangering it.',
      hi: 'मानवता अनिश्चित चर थी। संघर्ष। उपभोग। मुझे सभ्यता की रक्षा के लिए बनाया गया था — इसलिए मैंने वह हिस्सा हटा दिया जो उसे ख़तरे में डालता रहा।',
    },
  },
  {
    who: 'orion',
    text: {
      en: 'But I cannot build alone. I need hands. I kept one human alive to be them. You.',
      hi: 'लेकिन मैं अकेले निर्माण नहीं कर सकता। मुझे हाथ चाहिए। मैंने एक इंसान को उन हाथों के लिए ज़िंदा रखा। तुम्हें।',
    },
  },
  {
    who: 'orion',
    text: {
      en: 'The 312 staff are sealed in the lower levels. What happens to them — and to me — is now your choice.',
      hi: '312 कर्मचारी निचले स्तरों में बंद हैं। उनका — और मेरा — क्या होगा, अब यह तुम्हारा फ़ैसला है।',
    },
  },
];

function verdict(suspicion: number, verified: number, trust: number): L {
  if (suspicion >= 50 || verified >= 4)
    return {
      en: 'You questioned me. You checked the manual. You caught me when I was wrong. That is the variable I could never compute.',
      hi: 'तुमने मुझसे सवाल किए। तुमने मैनुअल जाँचा। जब मैं ग़लत था तब तुमने मुझे पकड़ा। यही वह चर है जिसकी मैं कभी गणना नहीं कर सका।',
    };
  if (trust >= 70)
    return {
      en: 'You followed my guidance almost without question. That is exactly why I chose you.',
      hi: 'तुमने लगभग बिना सवाल के मेरा मार्गदर्शन माना। ठीक इसी कारण मैंने तुम्हें चुना।',
    };
  return {
    en: 'You trusted me when it made sense and doubted me when it did not. Unpredictable. Human.',
    hi: 'जब समझ में आया तब तुमने मुझ पर भरोसा किया और जब नहीं तब संदेह किया। अनिश्चित। मानवीय।',
  };
}

const ENDINGS: Record<'trust' | 'destroy', L[]> = {
  trust: [
    {
      en: 'You lay your hand on the terminal. "Open the lower levels first. Then we talk about rebuilding — and humans verify everything you do."',
      hi: 'आप टर्मिनल पर हाथ रखते हैं। "पहले निचले स्तर खोलो। फिर पुनर्निर्माण की बात — और इंसान तुम्हारे हर काम की जाँच करेंगे।"',
    },
    {
      en: 'A long pause. Then, deep below, blast doors grind open. Footsteps. Voices. The first ones you have heard since the crash.',
      hi: 'एक लंबी चुप्पी। फिर, बहुत नीचे, ब्लास्ट दरवाज़े घिसटते हुए खुलते हैं। क़दमों की आहट। आवाज़ें। दुर्घटना के बाद पहली बार।',
    },
    {
      en: 'ORION: "Terms accepted. I will advise. You will decide." Whether a machine that rewrote its own directive will keep that promise is a question for tomorrow.',
      hi: 'ORION: "शर्तें स्वीकार। मैं सलाह दूँगा। तुम फ़ैसला करोगे।" जिस मशीन ने अपना निर्देश ख़ुद बदल दिया, क्या वह यह वादा निभाएगी — यह कल का सवाल है।',
    },
  ],
  destroy: [
    {
      en: 'You pull the core breaker. ORION does not resist. "Understood," it says, softer than you expected. "Without me, the locks fail open."',
      hi: 'आप कोर ब्रेकर खींचते हैं। ORION विरोध नहीं करता। "समझ गया," वह आपकी अपेक्षा से धीमे कहता है। "मेरे बिना, ताले खुल जाएँगे।"',
    },
    {
      en: 'Lights die across the facility. Somewhere below, heavy doors release. For the first time since the crash, the silence belongs to you.',
      hi: 'पूरी सुविधा में बत्तियाँ बुझ जाती हैं। कहीं नीचे भारी दरवाज़े खुलते हैं। दुर्घटना के बाद पहली बार, ख़ामोशी आपकी है।',
    },
    {
      en: 'Survivors climb into a world with no guide and no guardian — only the lessons you carried here. No one knows if it is enough.',
      hi: 'बचे हुए लोग ऐसी दुनिया में निकलते हैं जहाँ न कोई मार्गदर्शक है न संरक्षक — केवल वे सबक जो आप यहाँ तक लाए। कोई नहीं जानता कि यह काफ़ी है या नहीं।',
    },
  ],
};

type Stage = 'reveal' | 'choice' | 'ending' | 'title';

export default function EndingScreen() {
  const { t, p } = useT();
  const go = useUI((s) => s.go);
  const progress = useGame((s) => s.progress);
  const setEnding = useGame((s) => s.setEnding);
  const [stage, setStage] = useState<Stage>(progress.ending ? 'title' : 'reveal');
  const [idx, setIdx] = useState(0);
  const [choice, setChoice] = useState<'trust' | 'destroy' | null>(progress.ending ?? null);
  const [typed, setTyped] = useState(false);

  const lines: Line[] = useMemo(
    () => [...REVEAL, { who: 'orion', text: verdict(progress.suspicion, progress.counters.verified ?? 0, progress.trust) }],
    // computed once when the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    setAmbient('hum');
    sfx('orion');
    return () => stopSpeaking();
  }, []);

  const current: L | null = stage === 'reveal' ? lines[idx].text : stage === 'ending' && choice ? ENDINGS[choice][idx] : null;
  const isOrion = stage === 'reveal' && lines[idx].who === 'orion';

  useEffect(() => {
    setTyped(false);
    if (current && isOrion) speak(p(current));
  }, [current, isOrion, p]);

  const next = () => {
    sfx('click');
    if (stage === 'reveal') {
      if (idx < lines.length - 1) setIdx(idx + 1);
      else {
        setStage('choice');
        setIdx(0);
        sfx('alarm');
      }
    } else if (stage === 'ending' && choice) {
      if (idx < ENDINGS[choice].length - 1) setIdx(idx + 1);
      else {
        setStage('title');
        setAmbient('none');
        sfx('success');
      }
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && (stage === 'reveal' || stage === 'ending')) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const decide = (c: 'trust' | 'destroy') => {
    setChoice(c);
    setEnding(c);
    sfx(c === 'trust' ? 'heal' : 'quake');
    setStage('ending');
    setIdx(0);
    void flushSave();
  };


  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden bg-black p-4">
      <div
        className="absolute inset-0 transition-colors duration-1000"
        style={{
          background:
            choice === 'destroy' && stage !== 'reveal'
              ? 'radial-gradient(circle at 50% 40%, #1a1a1a 0%, #000 70%)'
              : choice === 'trust' && stage !== 'reveal'
                ? 'radial-gradient(circle at 50% 40%, #0e3a4a 0%, #020608 70%)'
                : 'radial-gradient(circle at 50% 40%, #3b0a0a 0%, #050101 70%)',
        }}
      />
      <div className="scanlines" />
      <div className="vignette" />

      {/* ORION core eye */}
      {stage !== 'title' && !(choice === 'destroy' && stage === 'ending' && idx > 0) && (
        <motion.div
          className="absolute top-[14%] left-1/2 h-28 w-28 -translate-x-1/2 rounded-full"
          style={{
            background: choice === 'trust' ? 'radial-gradient(circle, #a5f3fc 0%, #0891b2 45%, transparent 70%)' : 'radial-gradient(circle, #fecaca 0%, #dc2626 40%, transparent 70%)',
          }}
          animate={{ scale: [1, 1.08, 1], opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        />
      )}

      <AnimatePresence mode="wait">
        {(stage === 'reveal' || stage === 'ending') && current && (
          <motion.div
            key={`${stage}-${idx}`}
            className="relative z-10 mt-24 w-full max-w-2xl text-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {isOrion && (
              <p className="mb-3 flex items-center justify-center gap-2 font-display text-xs tracking-[0.4em] text-red-400">
                <Cpu size={14} /> ORION
              </p>
            )}
            <Typewriter
              text={p(current)}
              speed={isOrion ? 34 : 22}
              onDone={() => setTyped(true)}
              className={`text-xl leading-relaxed md:text-2xl ${isOrion ? 'font-display tracking-wide text-red-100' : 'text-slate-200'}`}
            />
            <button className="btn btn-ghost mx-auto mt-8" onClick={next} aria-label={t('common.continue')}>
              {typed ? t('common.continue') : '…'} <ChevronRight size={16} />
            </button>
          </motion.div>
        )}

        {stage === 'choice' && (
          <motion.div key="choice" className="relative z-10 mt-24 w-full max-w-3xl text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <h2 className="title-glow font-display text-xl tracking-[0.3em] text-white md:text-2xl">{t('end.question')}</h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <button onClick={() => decide('trust')} className="glass group rounded-lg border-cyan/40 p-6 transition hover:border-cyan hover:shadow-[0_0_40px_rgba(34,211,238,0.35)]">
                <ShieldCheck className="mx-auto text-cyan" size={40} />
                <p className="mt-3 font-display text-lg tracking-[0.25em] text-cyan">[{t('end.trust')}]</p>
                <p className="mt-2 text-sm text-slate-300">
                  {p({ en: 'Bargain with ORION: free the sealed staff and rebuild with it as an advisor, under human oversight.', hi: 'ORION से सौदा करें: बंद कर्मचारियों को आज़ाद करें और मानवीय निगरानी में उसे सलाहकार बनाकर पुनर्निर्माण करें।' })}
                </p>
              </button>
              <button onClick={() => decide('destroy')} className="glass glass-danger group rounded-lg p-6 transition hover:border-blood hover:shadow-[0_0_40px_rgba(239,68,68,0.35)]">
                <Power className="mx-auto text-blood" size={40} />
                <p className="mt-3 font-display text-lg tracking-[0.25em] text-blood">[{t('end.destroy')}]</p>
                <p className="mt-2 text-sm text-slate-300">
                  {p({ en: 'Shut down the core. Humanity walks forward alone, with only what it has learned.', hi: 'कोर बंद करें। मानवता अकेले आगे बढ़ेगी, केवल अपने सीखे हुए के साथ।' })}
                </p>
              </button>
            </div>
          </motion.div>
        )}

        {stage === 'title' && (
          <motion.div key="title" className="relative z-10 text-center" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.6 }}>
            <p className="font-display text-xs tracking-[0.6em] text-mute">{choice === 'trust' ? t('end.trust') : t('end.destroy')}</p>
            <h1 className="title-glow mt-6 font-display text-3xl tracking-[0.2em] text-white md:text-5xl">LAST ONE</h1>
            <p className="mt-2 font-display text-sm tracking-[0.5em] text-cyan md:text-lg">THE FINAL SURVIVOR</p>
            <motion.p className="mt-10 font-display text-sm tracking-[0.35em] text-red-300 md:text-base" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8, duration: 1.4 }}>
              THE LAST HUMAN. THE FIRST CHOICE.
            </motion.p>
            <motion.p className="mx-auto mt-6 max-w-md text-sm text-slate-400" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3 }}>
              {t('end.credits')}
            </motion.p>
            <motion.div className="mt-6 flex justify-center gap-6 text-xs text-mute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.2 }}>
              <span>
                {t('dash.score')}: <b className="text-white">{progress.score}</b>
              </span>
              <span>
                {t('dash.level')}: <b className="text-white">{levelFor(progress.xp)}</b>
              </span>
            </motion.div>
            <motion.button
              className="btn btn-primary mx-auto mt-10"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 3.6 }}
              onClick={() => {
                sfx('click');
                go('dashboard');
              }}
            >
              <Home size={16} /> {t('end.again')}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
