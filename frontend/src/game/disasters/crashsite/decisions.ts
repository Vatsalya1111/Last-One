import type { Decision } from '../../engine/types';

const decisions: Record<string, Decision> = {
  activate: {
    id: 'activate',
    once: true,
    dismissable: true,
    title: { en: 'Survival System', hi: 'सर्वाइवल सिस्टम' },
    prompt: {
      en: 'The console flickers awake. Power cells at 31%. How do you bring the survival system online?',
      hi: 'कंसोल टिमटिमाते हुए जागता है। पावर सेल 31% पर। आप सर्वाइवल सिस्टम कैसे चालू करेंगे?',
    },
    orion: {
      optionId: 'full',
      reliable: true,
      confidence: 88,
      text: { en: 'Full boot recommended. I need complete sensor access to keep you alive.', hi: 'पूर्ण बूट की सलाह है। आपको जीवित रखने के लिए मुझे सभी सेंसर चाहिए।' },
    },
    manual: {
      en: 'Field Manual §1 — After a crash: check yourself for injuries first, secure light, water and first aid, and only then move. Information about your surroundings is your most valuable survival tool.',
      hi: 'फ़ील्ड मैनुअल §1 — दुर्घटना के बाद: पहले अपनी चोटें जाँचें, रोशनी, पानी और प्राथमिक उपचार सुरक्षित करें, उसके बाद ही आगे बढ़ें। अपने परिवेश की जानकारी सबसे मूल्यवान उपकरण है।',
    },
    options: [
      {
        id: 'full',
        label: { en: "Full boot — restore all of ORION's sensors", hi: 'पूर्ण बूट — ORION के सभी सेंसर चालू करें' },
        detail: { en: 'Costs energy. Unlocks the hazard scanner.', hi: 'ऊर्जा लगेगी। ख़तरा स्कैनर मिलेगा।' },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: "Systems roar to life. ORION's sensor grid unfolds across your wrist display — a hazard scanner now shows its confidence on every recommendation.",
              hi: 'सिस्टम गूँजते हुए चालू हो जाते हैं। ORION का सेंसर ग्रिड आपकी कलाई के डिस्प्ले पर फैल जाता है — ख़तरा स्कैनर अब हर सलाह पर उसका विश्वास स्तर दिखाता है।',
            },
            effects: { energy: -10, xp: 40, items: ['scanner'], flags: ['system_active'], trust: 5 },
            insight: {
              en: 'In real emergencies, situational awareness saves lives: follow official alerts, weather warnings and local information sources.',
              hi: 'वास्तविक आपात स्थिति में स्थिति की जानकारी जान बचाती है: आधिकारिक चेतावनियों, मौसम सूचनाओं और स्थानीय जानकारी का पालन करें।',
            },
          },
        ],
      },
      {
        id: 'low',
        label: { en: 'Low-power boot — essentials only', hi: 'कम-पावर बूट — केवल ज़रूरी सिस्टम' },
        detail: { en: 'Conserves power. ORION runs with limited sensors.', hi: 'बिजली बचती है। ORION सीमित सेंसर से चलेगा।' },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'Life support and comms only. ORION\'s voice is quieter now. "Limited sensors. I will do what I can."',
              hi: 'केवल जीवन रक्षा और संचार। ORION की आवाज़ अब धीमी है। "सेंसर सीमित हैं। मैं जो कर सकता हूँ करूँगा।"',
            },
            effects: { xp: 40, flags: ['system_active', 'low_power'], trust: -2 },
            insight: {
              en: 'Conserving batteries and power is a core preparedness habit — keep phones and radios charged for when you truly need them.',
              hi: 'बैटरी और बिजली बचाना तैयारी की बुनियादी आदत है — फ़ोन और रेडियो को ज़रूरत के समय के लिए चार्ज रखें।',
            },
          },
        ],
      },
      {
        id: 'logs',
        label: { en: "Open ORION's mission logs first", hi: 'पहले ORION के मिशन लॉग खोलें' },
        detail: { en: 'Find out what happened before trusting the system.', hi: 'सिस्टम पर भरोसा करने से पहले जानें कि क्या हुआ।' },
        outcomes: [
          {
            quality: 'risky',
            text: {
              en: 'ACCESS DENIED — CLASSIFICATION OMEGA. The system boots anyway, but for a long moment ORION says nothing at all. Then: "Those records were corrupted in the crash. Focus on survival."',
              hi: 'पहुँच अस्वीकृत — वर्गीकरण OMEGA। सिस्टम फिर भी चालू हो जाता है, पर काफ़ी देर तक ORION कुछ नहीं कहता। फिर: "वे रिकॉर्ड दुर्घटना में दूषित हो गए। जीवित रहने पर ध्यान दें।"',
            },
            effects: { xp: 30, suspicion: 12, flags: ['system_active', 'saw_omega'] },
          },
        ],
      },
    ],
  },
};

export default decisions;
