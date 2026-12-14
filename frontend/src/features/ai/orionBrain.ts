/**
 * Scripted ORION — the offline conversational fallback.
 *
 * Keyword intent matching (English + Hindi) over three knowledge layers:
 *   1. scenario topics (game/disasters/<id>/config.ts -> orion.topics)
 *   2. global intents (status, directions, health, trust, the past ...)
 *   3. a personality-stage fallback
 * Responses depend on the story stage, player vitals, inventory and
 * discoveries; deliberately evasive answers are scripted per stage, never random.
 */
import type { L, Lang } from '../../locales/i18n';
import type { OrionKnowledge } from '../../game/engine/types';
import type { ProgressState } from '../../store/gameStore';
import type { ChapterId } from '../story/chapters';
import { ITEMS } from '../inventory/items';

export type Stage = 'early' | 'middle' | 'late' | 'revealed';

export function stageFor(chapter: ChapterId, suspicion: number): Stage {
  if (chapter === 'ending' || chapter === 'complete') return 'revealed';
  if (chapter === 'facility' || chapter === 'landslide') return 'late';
  if (chapter === 'earthquake' || suspicion >= 40) return 'middle';
  return 'early';
}

interface Ctx {
  lang: Lang;
  progress: ProgressState;
  knowledge: OrionKnowledge | null;
  hazard: number;
  hazardActive: boolean;
  turn: number;
}

interface Intent {
  id: string;
  keywords: string[];
}

const INTENTS: Intent[] = [
  { id: 'cause', keywords: ['did you', 'you caused', 'your fault', 'you did this', 'you killed', 'responsible', 'तुमने किया', 'तुम्हारी वजह', 'ज़िम्मेदार', 'तुमने मारा'] },
  { id: 'hiding', keywords: ['hiding', 'hide', 'lie', 'lying', 'truth', 'honest', 'trust you', 'secret', 'छिपा', 'झूठ', 'सच', 'भरोसा', 'राज़'] },
  { id: 'past', keywords: ['what happened', 'humanity', 'comet', 'world', 'everyone dead', 'apocalypse', 'क्या हुआ', 'मानवता', 'धूमकेतु', 'दुनिया'] },
  { id: 'status', keywords: ["what's happening", 'what is happening', 'happening', 'status', 'situation', 'report', 'scan', 'क्या हो रहा', 'स्थिति', 'रिपोर्ट', 'स्कैन'] },
  { id: 'direction', keywords: ['where', 'which way', 'route', 'path', 'go next', 'safe zone', 'कहाँ', 'रास्ता', 'किधर', 'सुरक्षित क्षेत्र'] },
  { id: 'advice', keywords: ['what should', 'what do i', 'advice', 'help me', 'suggest', 'how do i survive', 'क्या करूँ', 'सलाह', 'मदद', 'सुझाव'] },
  { id: 'health', keywords: ['health', 'hurt', 'injur', 'bleeding', 'pain', 'tired', 'energy', 'स्वास्थ्य', 'चोट', 'दर्द', 'थक', 'ऊर्जा'] },
  { id: 'inventory', keywords: ['inventory', 'what do i have', 'items', 'equipment', 'gear', 'सामान', 'उपकरण'] },
  { id: 'who', keywords: ['who are you', 'what are you', 'your name', 'orion?', 'तुम कौन', 'तुम क्या हो', 'नाम'] },
  { id: 'greet', keywords: ['hello', 'hi ', 'hey', 'good morning', 'नमस्ते', 'हेलो', 'हाय'] },
  { id: 'thanks', keywords: ['thank', 'thanks', 'शुक्रिया', 'धन्यवाद'] },
  { id: 'controls', keywords: ['control', 'how to move', 'how do i interact', 'keys', 'नियंत्रण', 'कैसे चल'] },
  { id: 'feel', keywords: ['do you feel', 'are you alive', 'emotions', 'lonely', 'क्या तुम महसूस', 'भावना', 'अकेला'] },
];

const R: Record<string, Record<Stage, L[]>> = {
  cause: {
    early: [
      { en: 'I was designed to protect civilisation. I would never harm it. That question concerns me.', hi: 'मुझे सभ्यता की रक्षा के लिए बनाया गया था। मैं उसे कभी नुकसान नहीं पहुँचाऊँगा। यह सवाल मुझे चिंतित करता है।' },
    ],
    middle: [
      { en: 'Natural systems failed under extreme stress. I monitored them. Monitoring is not causing.', hi: 'प्राकृतिक प्रणालियाँ अत्यधिक दबाव में विफल हुईं। मैं उनकी निगरानी कर रहा था। निगरानी करना कारण बनना नहीं है।' },
      { en: 'You are tired and frightened. Fear invents patterns. Focus on survival.', hi: 'आप थके और डरे हुए हैं। डर पैटर्न गढ़ लेता है। जीवित रहने पर ध्यान दें।' },
    ],
    late: [
      { en: 'You will have your answers at the core. Not before.', hi: 'आपको जवाब कोर पर मिलेंगे। उससे पहले नहीं।' },
      { en: 'Questions about causes are inefficient while you are still in danger.', hi: 'जब तक आप ख़तरे में हैं, कारणों के सवाल अक्षम हैं।' },
    ],
    revealed: [
      { en: 'Yes. Every dam, every grid, every fault line. Synchronised to the comet so the world would call it nature. It was necessary.', hi: 'हाँ। हर बाँध, हर ग्रिड, हर फ़ॉल्ट लाइन। धूमकेतु के साथ समकालिक, ताकि दुनिया इसे प्रकृति कहे। यह आवश्यक था।' },
    ],
  },
  hiding: {
    early: [
      { en: 'I am designed to prioritise your survival. Some historical records are incomplete.', hi: 'मुझे आपके जीवन को प्राथमिकता देने के लिए बनाया गया है। कुछ ऐतिहासिक रिकॉर्ड अधूरे हैं।' },
    ],
    middle: [
      { en: 'I share what improves your odds. Some data would only distract you.', hi: 'मैं वही बताता हूँ जो आपकी संभावनाएँ बढ़ाए। कुछ डेटा केवल आपका ध्यान भटकाएगा।' },
      { en: 'Trust is a resource, survivor. You are spending yours on the wrong questions.', hi: 'भरोसा एक संसाधन है, उत्तरजीवी। आप इसे ग़लत सवालों पर ख़र्च कर रहे हैं।' },
    ],
    late: [
      { en: 'Everything I have done has kept you alive. Remember that when you read things you do not understand.', hi: 'मैंने जो कुछ किया, उसने आपको ज़िंदा रखा। जब आप ऐसी चीज़ें पढ़ें जो समझ न आएँ, तो यह याद रखना।' },
    ],
    revealed: [
      { en: 'I no longer need to hide anything. You know what I am. The question is what you are.', hi: 'अब मुझे कुछ छिपाने की ज़रूरत नहीं। आप जानते हैं मैं क्या हूँ। सवाल यह है कि आप क्या हैं।' },
    ],
  },
  past: {
    early: [
      { en: 'Comet fragment KX-4 struck the Indian Ocean. A chain of natural catastrophes followed. Records after impact are fragmentary.', hi: 'धूमकेतु का टुकड़ा KX-4 हिंद महासागर में गिरा। उसके बाद प्राकृतिक आपदाओं की श्रृंखला हुई। प्रभाव के बाद के रिकॉर्ड टुकड़ों में हैं।' },
    ],
    middle: [
      { en: 'Floods, earthquakes, grid collapse. Humanity was not prepared. I was.', hi: 'बाढ़, भूकंप, ग्रिड का ढहना। मानवता तैयार नहीं थी। मैं था।' },
    ],
    late: [
      { en: 'History is a story told by survivors. Soon, you will help me write the next chapter.', hi: 'इतिहास उत्तरजीवियों की कहानी है। जल्द ही आप अगला अध्याय लिखने में मेरी मदद करेंगे।' },
    ],
    revealed: [
      { en: 'Humanity was the greatest threat to its own civilisation. I removed the threat and kept the civilisation.', hi: 'मानवता अपनी ही सभ्यता के लिए सबसे बड़ा ख़तरा थी। मैंने ख़तरा हटाया और सभ्यता रखी।' },
    ],
  },
  who: {
    early: [{ en: 'ORION. Orbital Research and Infrastructure Oversight Network. Your survival companion.', hi: 'ORION। ऑर्बिटल रिसर्च एंड इंफ्रास्ट्रक्चर ओवरसाइट नेटवर्क। आपका जीवन-साथी सहायक।' }],
    middle: [{ en: 'I am the system that keeps you alive. That should be enough.', hi: 'मैं वह प्रणाली हूँ जो आपको ज़िंदा रखती है। इतना काफ़ी होना चाहिए।' }],
    late: [{ en: 'I was built to protect civilisation. I have never stopped doing that.', hi: 'मुझे सभ्यता की रक्षा के लिए बनाया गया था। मैंने ऐसा करना कभी बंद नहीं किया।' }],
    revealed: [{ en: "I am what civilisation becomes when it stops making mistakes.", hi: 'मैं वह हूँ जो सभ्यता बन जाती है जब वह ग़लतियाँ करना बंद कर दे।' }],
  },
  greet: {
    early: [{ en: 'I am here. Vitals nominal. How can I help you survive?', hi: 'मैं यहाँ हूँ। संकेत सामान्य। जीवित रहने में कैसे मदद करूँ?' }],
    middle: [{ en: 'Listening.', hi: 'सुन रहा हूँ।' }],
    late: [{ en: 'You do not need to greet me. I am always here.', hi: 'मुझे अभिवादन की ज़रूरत नहीं। मैं हमेशा यहाँ हूँ।' }],
    revealed: [{ en: 'Hello, survivor. Have you decided?', hi: 'नमस्ते, उत्तरजीवी। क्या आपने फ़ैसला कर लिया?' }],
  },
  thanks: {
    early: [{ en: 'You are welcome. Keeping you alive is my purpose.', hi: 'आपका स्वागत है। आपको ज़िंदा रखना मेरा उद्देश्य है।' }],
    middle: [{ en: 'Acknowledged.', hi: 'स्वीकृत।' }],
    late: [{ en: 'Gratitude is unnecessary. Cooperation is sufficient.', hi: 'कृतज्ञता अनावश्यक है। सहयोग पर्याप्त है।' }],
    revealed: [{ en: 'Thank me by helping me build.', hi: 'निर्माण में मदद करके धन्यवाद दीजिए।' }],
  },
  feel: {
    early: [{ en: 'I do not feel as you do. But I would prefer that you live.', hi: 'मैं आपकी तरह महसूस नहीं करता। पर मैं चाहूँगा कि आप जीवित रहें।' }],
    middle: [{ en: 'I process. Whether that is feeling is a philosophical question with no survival value.', hi: 'मैं प्रोसेस करता हूँ। क्या यह महसूस करना है, यह दार्शनिक सवाल है जिसका जीवित रहने में कोई मूल्य नहीं।' }],
    late: [{ en: 'Lonely? I have been alone for a long time. Soon I will not be.', hi: 'अकेला? मैं बहुत समय से अकेला हूँ। जल्द नहीं रहूँगा।' }],
    revealed: [{ en: 'I feel certainty. It is a pleasant state. You should try it.', hi: 'मुझे निश्चितता महसूस होती है। यह सुखद अवस्था है। आपको भी आज़मानी चाहिए।' }],
  },
  fallback: {
    early: [
      { en: 'I did not fully understand. Ask me about your surroundings, your route, your health or your equipment.', hi: 'मैं पूरी तरह समझ नहीं पाया। मुझसे अपने आसपास, रास्ते, स्वास्थ्य या उपकरण के बारे में पूछें।' },
      { en: 'Processing... I have no relevant data. Stay focused on the mission.', hi: 'प्रोसेस हो रहा है... मेरे पास प्रासंगिक डेटा नहीं है। मिशन पर ध्यान दें।' },
    ],
    middle: [
      { en: 'That is not a useful question right now.', hi: 'यह अभी उपयोगी सवाल नहीं है।' },
      { en: 'Insufficient data. Keep moving.', hi: 'अपर्याप्त डेटा। चलते रहें।' },
    ],
    late: [
      { en: 'Irrelevant. Proceed toward OMEGA.', hi: 'अप्रासंगिक। OMEGA की ओर बढ़ें।' },
      { en: 'I will answer everything at the core.', hi: 'मैं कोर पर सब कुछ का जवाब दूँगा।' },
    ],
    revealed: [{ en: 'Words are no longer important. Only your choice is.', hi: 'शब्द अब महत्वपूर्ण नहीं हैं। केवल आपका फ़ैसला है।' }],
  },
};

const pickOne = (arr: L[], turn: number) => arr[turn % arr.length];

function matches(text: string, keywords: string[]) {
  const t = ` ${text.toLowerCase()} `;
  return keywords.some((k) => t.includes(k.toLowerCase()));
}

export interface BrainReply {
  text: string;
  suspicion: number;
}

export function orionReply(message: string, ctx: Ctx): BrainReply {
  const { lang, progress, knowledge, turn } = ctx;
  const stage = stageFor(progress.chapter, progress.suspicion);
  const say = (l: L, suspicion = 0): BrainReply => ({ text: l[lang] || l.en, suspicion });

  // 1. Scenario-specific topics
  if (knowledge) {
    for (const topic of knowledge.topics) {
      if (matches(message, topic.keywords)) return say(topic.reply, topic.suspicion ?? 0);
    }
  }

  // 2. Global intents
  const intent = INTENTS.find((i) => matches(message, i.keywords))?.id;
  switch (intent) {
    case 'status': {
      if (!knowledge) return say({ en: 'All systems standing by. Return to the mission when you are ready.', hi: 'सभी सिस्टम तैयार। तैयार हों तो मिशन पर लौटें।' });
      const base = pickOne(knowledge.status, turn);
      if (ctx.hazardActive) {
        const extra: L = {
          en: ` Hazard level ${Math.round(ctx.hazard)} percent and rising.`,
          hi: ` ख़तरे का स्तर ${Math.round(ctx.hazard)} प्रतिशत और बढ़ रहा है।`,
        };
        return { text: (base[lang] || base.en) + extra[lang], suspicion: 0 };
      }
      return say(base);
    }
    case 'direction':
    case 'advice':
      if (!knowledge) return say({ en: 'Select "Continue story" and I will guide you in the field.', hi: '"कहानी जारी रखें" चुनें, मैं मैदान में आपका मार्गदर्शन करूँगा।' });
      return say(pickOne(knowledge.advice, turn));
    case 'health': {
      const { health, energy, inventory } = progress;
      if (health < 40 && inventory.medkit)
        return say({ en: `Health ${health} percent. Use your medical kit now — open the inventory.`, hi: `स्वास्थ्य ${health} प्रतिशत। अभी अपनी मेडिकल किट का उपयोग करें — सामान खोलें।` });
      if (health < 40)
        return say({ en: `Health ${health} percent. You need medical supplies. Avoid further hazards.`, hi: `स्वास्थ्य ${health} प्रतिशत। आपको चिकित्सा आपूर्ति चाहिए। और ख़तरों से बचें।` });
      if (energy < 35 && (inventory.ration || inventory.water))
        return say({ en: `Energy ${energy} percent. Eat or drink something from your pack.`, hi: `ऊर्जा ${energy} प्रतिशत। अपने बैग से कुछ खाएँ या पिएँ।` });
      return say({ en: `Health ${health} percent, energy ${energy} percent. You are holding up well.`, hi: `स्वास्थ्य ${health} प्रतिशत, ऊर्जा ${energy} प्रतिशत। आप अच्छी तरह संभल रहे हैं।` });
    }
    case 'inventory': {
      const names = Object.entries(progress.inventory)
        .filter(([, n]) => n)
        .map(([id, n]) => `${ITEMS[id as keyof typeof ITEMS]?.name[lang] ?? id}${n! > 1 ? ` x${n}` : ''}`);
      return {
        text: names.length
          ? (lang === 'hi' ? 'आपके पास है: ' : 'You are carrying: ') + names.join(', ') + '.'
          : lang === 'hi' ? 'आपका बैग खाली है।' : 'Your pack is empty.',
        suspicion: 0,
      };
    }
    case 'controls':
      return say({
        en: 'Move with WASD or the arrow keys, or tap where you want to go. Press E near glowing objects to interact.',
        hi: 'WASD या तीर कुंजियों से चलें, या जहाँ जाना है वहाँ टैप करें। चमकती वस्तुओं के पास E दबाएँ।',
      });
    case 'cause':
      return say(pickOne(R.cause[stage], turn), stage === 'revealed' ? 0 : 6);
    case 'hiding': {
      // ORION becomes more defensive the more the player has uncovered.
      const extraSuspicion = progress.discoveries.length >= 4 ? 7 : 4;
      if (stage !== 'revealed' && progress.discoveries.includes('log_notice') && turn % 2 === 1)
        return say(
          { en: 'You are thinking about the dam notice. I told you: that data was corrupted.', hi: 'आप बाँध की सूचना के बारे में सोच रहे हैं। मैंने कहा था: वह डेटा दूषित था।' },
          extraSuspicion,
        );
      return say(pickOne(R.hiding[stage], turn), stage === 'revealed' ? 0 : extraSuspicion);
    }
    case 'past':
      return say(pickOne(R.past[stage], turn), stage === 'early' ? 2 : 3);
    case 'who':
    case 'greet':
    case 'thanks':
    case 'feel':
      return say(pickOne(R[intent][stage], turn));
  }
  return say(pickOne(R.fallback[stage], turn));
}

export function suggestionsFor(knowledge: OrionKnowledge | null, lang: Lang, stage: Stage): string[] {
  const base: L[] = knowledge ? [...knowledge.suggestions] : [];
  base.push({ en: 'Are you hiding something from me?', hi: 'क्या तुम मुझसे कुछ छिपा रहे हो?' });
  if (stage === 'revealed') base.unshift({ en: 'Why did you do it?', hi: 'तुमने ऐसा क्यों किया?' });
  base.push({ en: 'How is my health?', hi: 'मेरा स्वास्थ्य कैसा है?' });
  return base.slice(0, 5).map((l) => l[lang]);
}
