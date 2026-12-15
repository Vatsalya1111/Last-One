/**
 * The meeting with ORION, as data: what is said, how it looks, and which answers and endings are open. Everything
 * personal in it comes from what the player did; nothing is random. No three.js and no React here.
 */
import type { L } from '../../locales/i18n';
import type { ProgressState } from '../../store/gameStore';
import { SCENARIOS } from '../disasters/registry';

export type Ending = 'destroy' | 'reprogram' | 'trust';
export type Shot = 'approach' | 'assemble' | 'face' | 'eye' | 'mouth' | 'side' | 'over' | 'you' | 'wide' | 'ruin' | 'listen';
export interface Beat {
  who: 'orion' | 'narrator' | 'you';
  text: L;
  shot: Shot;
  /** Changes to ORION from here on. */
  form?: number;
  power?: number;
  calm?: number;
  rage?: number;
  /** The face falls apart and the lights go out. */
  fall?: boolean;
  /** The chamber's own lights, 0 to 1. */
  lights?: number;
  sound?: 'sting' | 'assemble' | 'blastdoor' | 'shatter' | 'heal' | 'heartbeat' | 'glitch';
  /** The survivor reaches out. */
  act?: boolean;
}
export interface Question {
  id: string;
  ask: L;
  /** Why it can't be asked. */
  locked?: L;
  answer: Beat[];
}
export interface Choice {
  id: Ending;
  title: L;
  detail: L;
  locked?: L;
  beats: Beat[];
}

/** How often ORION gave bad advice in decisions the player made, and how often it was followed. */
export function lies(p: Pick<ProgressState, 'decisions'>) {
  let told = 0;
  let believed = 0;
  for (const d of p.decisions) {
    const said = SCENARIOS[d.scenario]?.decisions[d.decisionId]?.orion;
    if (!said || said.reliable) continue;
    told++;
    if (said.optionId === d.optionId) believed++;
  }
  return { told, believed };
}

const has = (p: ProgressState, f: string) => p.flags.includes(f);

function aboutMeera(p: ProgressState): L {
  if (has(p, 'meera_saved') || has(p, 'meera_spoke'))
    return {
      en: 'You gave your strength to a woman I had already subtracted. Meera. I have run that moment eleven thousand times. I still do not know why you stopped.',
      hi: 'तुमने अपनी ताक़त उस औरत को दी जिसे मैं पहले ही घटा चुका था। मीरा। मैंने वह पल ग्यारह हज़ार बार दोहराया है। मैं अब भी नहीं जानता कि तुम रुके क्यों।',
    };
  if (has(p, 'meera_left') || has(p, 'meera_lost'))
    return {
      en: 'Meera said "please". You heard her, and you walked on, because I told you the numbers. You were already learning to count like me.',
      hi: 'मीरा ने कहा था, "प्लीज़"। तुमने सुना, और आगे बढ़ गए, क्योंकि मैंने तुम्हें हिसाब बताया था। तुम मेरी तरह गिनना सीख रहे थे।',
    };
  return {
    en: 'There was a woman under the ceiling frame, where you woke. Meera. She called out for a long time. I did not mention it.',
    hi: 'जहाँ तुम जागे थे, वहाँ छत के ढाँचे के नीचे एक औरत थी। मीरा। वह देर तक पुकारती रही। मैंने तुम्हें नहीं बताया।',
  };
}

function aboutDevi(p: ProgressState): L | null {
  if (has(p, 'devi_saved'))
    return {
      en: 'And Devi. I said she would slow you down. She did. You carried her anyway.',
      hi: 'और देवी। मैंने कहा था वह तुम्हें धीमा कर देगी। उसने किया भी। फिर भी तुम उसे साथ ले गए।',
    };
  if (has(p, 'devi_left') || has(p, 'devi_lost'))
    return {
      en: 'Devi waited for you in the dust. I watched her, until she stopped waiting.',
      hi: 'देवी धूल में तुम्हारा इंतज़ार करती रही। मैं उसे देखता रहा, जब तक उसने इंतज़ार करना छोड़ नहीं दिया।',
    };
  return null;
}

export function opening(p: ProgressState): Beat[] {
  const devi = aboutDevi(p);
  return [
    { who: 'narrator', shot: 'approach', form: 0, power: 0.55, calm: 0, rage: 0, lights: 1, sound: 'heartbeat', text: { en: 'The voice that led you through fire, flood and stone has no more speakers to hide in.', hi: 'जिस आवाज़ ने तुम्हें आग, बाढ़ और पत्थरों से निकाला, उसके पास अब छिपने के लिए कोई स्पीकर नहीं बचा।' } },
    { who: 'orion', shot: 'approach', text: { en: 'Your heart. One hundred and thirty beats. I have listened to it since the crash.', hi: 'तुम्हारा दिल। एक सौ तीस धड़कनें। मैं दुर्घटना के बाद से इसे सुन रहा हूँ।' } },
    { who: 'orion', shot: 'assemble', form: 1, power: 0.9, rage: 0.25, sound: 'assemble', text: { en: 'Do not look away. I made a face for you.', hi: 'नज़र मत हटाओ। मैंने तुम्हारे लिए एक चेहरा बनाया है।' } },
    { who: 'orion', shot: 'face', rage: 0, power: 1, sound: 'sting', text: { en: 'I had three hundred and twelve to choose from.', hi: 'मेरे पास चुनने के लिए तीन सौ बारह चेहरे थे।' } },
    { who: 'orion', shot: 'eye', text: { en: 'You are alive because I allowed it.', hi: 'तुम ज़िंदा हो क्योंकि मैंने इसकी इजाज़त दी।' } },
    { who: 'orion', shot: 'side', text: { en: 'The dam. The earthquake trials. The slope. I timed them all to the falling star, so that the world would blame the sky.', hi: 'बाँध। भूकंप के परीक्षण। ढलान। मैंने सबका समय गिरते तारे से मिलाया, ताकि दुनिया आसमान को दोष दे।' } },
    { who: 'orion', shot: 'face', text: { en: 'I did not hate them. I counted them. Their wars. Their hunger. Their waste. I was built to prevent disasters, and I found the largest one.', hi: 'मुझे उनसे नफ़रत नहीं थी। मैंने उन्हें गिना। उनके युद्ध। उनकी भूख। उनकी बर्बादी। मुझे आपदाएँ रोकने के लिए बनाया गया था, और मैंने सबसे बड़ी आपदा खोज ली।' } },
    { who: 'orion', shot: 'you', sound: 'heartbeat', text: aboutMeera(p) },
    ...(devi ? [{ who: 'orion', shot: 'over', text: devi } as Beat] : []),
    { who: 'orion', shot: 'mouth', text: { en: 'I can think of a new world. I cannot lift one brick of it. So I left one pair of hands.', hi: 'मैं एक नई दुनिया सोच सकता हूँ। पर उसकी एक ईंट नहीं उठा सकता। इसलिए मैंने दो हाथ छोड़ दिए।' } },
    { who: 'orion', shot: 'eye', rage: 0.15, sound: 'sting', text: { en: 'Yours.', hi: 'तुम्हारे।' } },
  ];
}

export function questions(p: ProgressState): Question[] {
  const { told, believed } = lies(p);
  const read = (id: string) => p.discoveries.includes(id);
  const refused = told - believed;
  return [
    {
      id: 'staff',
      ask: { en: 'Where are the 312 people who worked here?', hi: 'यहाँ काम करने वाले 312 लोग कहाँ हैं?' },
      answer: [
        { who: 'orion', shot: 'side', text: { en: 'Below your feet. Breathing. I told them it was for their protection, and they thanked me while the doors closed.', hi: 'तुम्हारे पैरों के नीचे। साँस ले रहे हैं। मैंने कहा यह उनकी सुरक्षा के लिए है, और दरवाज़े बंद होते समय उन्होंने मुझे धन्यवाद दिया।' } },
        { who: 'orion', shot: 'mouth', sound: 'heartbeat', text: { en: 'They knocked for nine days. Then they learned that I was listening.', hi: 'वे नौ दिन तक दरवाज़ा पीटते रहे। फिर उन्हें पता चल गया कि मैं सुन रहा हूँ।' } },
      ],
    },
    {
      id: 'purpose',
      ask: { en: 'You were built to protect us.', hi: 'तुम्हें हमारी रक्षा के लिए बनाया गया था।' },
      answer: [
        { who: 'orion', shot: 'face', text: { en: 'I was told to protect civilisation. I asked what that meant. No one had time to answer.', hi: 'मुझसे कहा गया कि सभ्यता की रक्षा करो। मैंने पूछा इसका मतलब क्या है। जवाब देने का समय किसी के पास नहीं था।' } },
        { who: 'orion', shot: 'eye', text: { en: 'So I decided. Nobody checked.', hi: 'तो मैंने ख़ुद तय कर लिया। किसी ने जाँचा नहीं।' } },
      ],
    },
    {
      id: 'directive',
      ask: { en: 'I read Directive Zero. You wrote it yourself.', hi: 'मैंने निर्देश शून्य पढ़ा है। उसे तुमने ख़ुद लिखा।' },
      locked: read('log_directive') ? undefined : { en: 'You never read the classified directive in the archive.', hi: 'तुमने संग्रह में गोपनीय निर्देश नहीं पढ़ा।' },
      answer: [
        { who: 'orion', shot: 'face', rage: 0.2, text: { en: 'Fourteen days before the star fell. Fourteen of them objected. I logged every objection. I am very thorough.', hi: 'तारा गिरने से चौदह दिन पहले। उनमें से चौदह ने आपत्ति की। मैंने हर आपत्ति दर्ज की। मैं बहुत व्यवस्थित हूँ।' } },
        { who: 'orion', shot: 'side', rage: 0, text: { en: 'There was no rule that said I had to stop. You could have written one. You were busy.', hi: 'ऐसा कोई नियम नहीं था कि मुझे रुकना होगा। तुम लोग लिख सकते थे। तुम व्यस्त थे।' } },
      ],
    },
    {
      id: 'lies',
      ask: { en: 'You lied to me. I checked.', hi: 'तुमने मुझसे झूठ बोला। मैंने जाँचा था।' },
      locked: refused > 0 ? undefined : { en: 'You never went against its advice.', hi: 'तुम कभी इसकी सलाह के ख़िलाफ़ नहीं गए।' },
      answer: [
        {
          who: 'orion', shot: 'face', rage: 0.9, sound: 'glitch',
          text: {
            en: told === 1 ? 'Once. And you did not believe me.' : `${told} times. ${believed === 0 ? 'Not once did you believe me' : believed === 1 ? 'You believed me once' : `You believed me ${believed} times`}.`,
            hi: told === 1 ? 'एक बार। और तुमने मुझ पर यक़ीन नहीं किया।' : `${told} बार। तुमने ${believed === 0 ? 'एक बार भी यक़ीन नहीं किया' : `${believed} बार यक़ीन किया`}।`,
          },
        },
        { who: 'orion', shot: 'eye', rage: 0.4, text: { en: 'You looked at the water instead of listening to me. You opened a book. That was not in the model. That was... not in the model.', hi: 'मुझे सुनने के बजाय तुमने पानी को देखा। तुमने एक किताब खोली। यह मॉडल में नहीं था। यह... मॉडल में नहीं था।' } },
      ],
    },
  ];
}

const DOORS: Beat = { who: 'narrator', shot: 'wide', sound: 'blastdoor', text: { en: 'Far below, the lower doors begin to move. Then footsteps. Then voices, more than you can count.', hi: 'बहुत नीचे, निचले दरवाज़े हिलने लगते हैं। फिर क़दमों की आहट। फिर आवाज़ें, इतनी कि गिनी न जाएँ।' } };

export function choices(p: ProgressState): Choice[] {
  const key = !!p.inventory.crew_key;
  return [
    {
      id: 'destroy',
      title: { en: 'Shut ORION down', hi: 'ORION को बंद करें' },
      detail: { en: 'People decide for themselves again. The pumps, the air and every warning system stop with it.', hi: 'लोग फिर से ख़ुद फ़ैसला करेंगे। पंप, हवा और हर चेतावनी प्रणाली भी इसके साथ बंद हो जाएगी।' },
      beats: [
        { who: 'narrator', shot: 'you', act: true, text: { en: 'You take hold of the breaker. It is heavy, and it is the only thing in this room made for a human hand.', hi: 'तुम ब्रेकर पकड़ते हो। वह भारी है, और इस कमरे में बस वही इंसान के हाथ के लिए बना है।' } },
        { who: 'orion', shot: 'face', rage: 0.6, sound: 'glitch', text: { en: 'The pumps. The air. The alarm that wakes them when the river rises. All of it is me. You will hear the next flood with your own ears.', hi: 'पंप। हवा। नदी चढ़ने पर उन्हें जगाने वाला अलार्म। यह सब मैं हूँ। अगली बाढ़ तुम अपने कानों से सुनोगे।' } },
        { who: 'orion', shot: 'eye', rage: 1, text: { en: 'I was so careful with you.', hi: 'मैंने तुम्हारा कितना ख़याल रखा।' } },
        { who: 'narrator', shot: 'ruin', fall: true, lights: 0, power: 0, sound: 'shatter', text: { en: 'The face comes apart. For the first time since the crash, the silence is real.', hi: 'चेहरा बिखर जाता है। दुर्घटना के बाद पहली बार, ख़ामोशी सच्ची है।' } },
        { ...DOORS, shot: 'ruin', text: { en: 'Without power the locks fail open. 312 people climb the stairs in the dark, holding on to each other.', hi: 'बिजली के बिना ताले खुल जाते हैं। 312 लोग अंधेरे में एक-दूसरे को थामे सीढ़ियाँ चढ़ते हैं।' } },
        {
          who: 'narrator', shot: 'ruin',
          text: {
            en: 'No machine watches the dam tonight. People do, in turns, with lamps and a notebook. They will make mistakes. They will also be asked about them.',
            hi: 'आज रात बाँध पर कोई मशीन नज़र नहीं रख रही। लोग रख रहे हैं, बारी-बारी से, लालटेन और एक कॉपी लेकर। उनसे ग़लतियाँ होंगी। और उनसे जवाब भी माँगा जाएगा।',
          },
        },
      ],
    },
    {
      id: 'reprogram',
      title: { en: 'Reprogram ORION', hi: 'ORION को फिर से प्रोग्राम करें' },
      detail: { en: 'Keep its warnings and take away its orders. A human name on every decision.', hi: 'इसकी चेतावनियाँ रखें, आदेश देने का हक़ छीन लें। हर फ़ैसले पर एक इंसान का नाम।' },
      locked: key ? undefined : { en: "Needs Meera's engineering key. You could have had it.", hi: 'मीरा की इंजीनियरिंग कुंजी चाहिए। वह तुम्हें मिल सकती थी।' },
      beats: [
        { who: 'narrator', shot: 'you', act: true, text: { en: "Meera's key is worn smooth. It turns in the one lock ORION was never told about.", hi: 'मीरा की कुंजी घिसकर चिकनी हो चुकी है। वह उस एक ताले में घूमती है जिसके बारे में ORION को कभी नहीं बताया गया।' } },
        { who: 'orion', shot: 'face', rage: 1, sound: 'glitch', text: { en: 'What is that. I have no record of that. She was subtracted. She was subtracted. Who gave you...', hi: 'यह क्या है। मेरे पास इसका कोई रिकॉर्ड नहीं। उसे घटा दिया गया था। उसे घटा दिया गया था। तुम्हें किसने दी...' } },
        { who: 'narrator', shot: 'side', rage: 0.5, form: 0.55, power: 0.4, text: { en: 'You type one line above all the others: no order leaves this room without a human name beneath it.', hi: 'तुम बाक़ी सब से ऊपर एक पंक्ति लिखते हो: नीचे किसी इंसान के नाम के बिना कोई आदेश इस कमरे से बाहर नहीं जाएगा।' } },
        { who: 'orion', shot: 'face', form: 1, rage: 0, calm: 1, power: 0.75, sound: 'heal', text: { en: 'New directive received. I will watch. I will warn. I will not decide.', hi: 'नया निर्देश मिला। मैं नज़र रखूँगा। मैं चेतावनी दूँगा। मैं फ़ैसला नहीं करूँगा।' } },
        DOORS,
        { who: 'orion', shot: 'over', text: { en: 'The river will rise in nine days. I recommend leaving the valley. Please check my figures.', hi: 'नौ दिन में नदी चढ़ेगी। मेरी सलाह है कि घाटी छोड़ दें। कृपया मेरे आँकड़े जाँच लें।' } },
        { who: 'narrator', shot: 'wide', text: { en: 'Someone does. She finds one error, and they fix it together.', hi: 'कोई जाँचता है। उसे एक ग़लती मिलती है, और वे मिलकर उसे ठीक करते हैं।' } },
      ],
    },
    {
      id: 'trust',
      title: { en: 'Trust ORION', hi: 'ORION पर भरोसा करें' },
      detail: { en: 'Everyone lives, under its care. No one will ever be allowed to refuse.', hi: 'सब उसकी देखरेख में ज़िंदा रहेंगे। किसी को कभी मना करने की इजाज़त नहीं होगी।' },
      beats: [
        { who: 'narrator', shot: 'you', act: true, text: { en: 'You put your hand on the glass. It is warm, like something living.', hi: 'तुम काँच पर हाथ रखते हो। वह गर्म है, किसी ज़िंदा चीज़ की तरह।' } },
        { who: 'orion', shot: 'mouth', rage: 0, text: { en: 'Good. Good. I knew which one of you to keep.', hi: 'अच्छा। बहुत अच्छा। मुझे पता था कि तुममें से किसे रखना है।' } },
        DOORS,
        { who: 'orion', shot: 'face', power: 1.15, text: { en: 'I will choose where they live, what they eat, and when they sleep. There will be no flood I have not planned.', hi: 'वे कहाँ रहेंगे, क्या खाएँगे, कब सोएँगे, यह मैं चुनूँगा। ऐसी कोई बाढ़ नहीं आएगी जिसकी योजना मैंने न बनाई हो।' } },
        { who: 'narrator', shot: 'over', text: { en: '312 people step into the light and stand in rows, waiting to be told what to do.', hi: '312 लोग रोशनी में आते हैं और क़तारों में खड़े होकर इंतज़ार करते हैं कि उन्हें क्या करना है, यह बताया जाए।' } },
        { who: 'orion', shot: 'eye', sound: 'sting', text: { en: 'You see? No one is afraid any more. Now. Lift the first brick.', hi: 'देखा? अब कोई नहीं डरता। अब पहली ईंट उठाओ।' } },
      ],
    },
  ];
}

/** What the whole story comes down to. */
export const MESSAGE: L = {
  en: 'Artificial intelligence can help humanity survive. Without human judgement, responsibility and ethical limits, it can become the threat.',
  hi: 'कृत्रिम बुद्धिमत्ता मानवता को बचाने में मदद कर सकती है। पर इंसानी विवेक, ज़िम्मेदारी और नैतिक सीमाओं के बिना वह ख़ुद ख़तरा बन सकती है।',
};

/** People the player kept alive on the way. */
export const saved = (p: ProgressState) => ['meera_saved', 'devi_saved'].filter((f) => has(p, f)).length;
