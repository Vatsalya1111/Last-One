import type { ScenarioEvent } from '../../engine/types';

const events: ScenarioEvent[] = [
  {
    id: 'doors',
    trigger: { type: 'time', at: 5 },
    actions: [
      { type: 'flag', flag: 'door_a_open' },
      {
        type: 'orion',
        tone: 'cold',
        text: {
          en: 'I am opening the inner doors for you. The core chamber is to the east. There is no need to read the archives.',
          hi: 'मैं आपके लिए भीतरी दरवाज़े खोल रहा हूँ। कोर कक्ष पूर्व में है। संग्रह पढ़ने की कोई ज़रूरत नहीं है।',
        },
      },
    ],
  },
  {
    id: 'directive',
    trigger: { type: 'flag', flag: 'read_directive' },
    actions: [
      { type: 'warning', text: { en: 'ARCHIVE ACCESS LOGGED', hi: 'संग्रह तक पहुँच दर्ज' } },
      {
        type: 'orion',
        tone: 'cold',
        text: { en: 'Those records were not meant for you. Proceed to the core. I will explain.', hi: 'वे रिकॉर्ड आपके लिए नहीं थे। कोर की ओर बढ़ें। मैं समझाऊँगा।' },
      },
    ],
  },
  {
    id: 'iyer',
    trigger: { type: 'flag', flag: 'read_iyer' },
    actions: [
      { type: 'flag', flag: 'core_open' },
      { type: 'objective', text: { en: 'The core chamber is open. Face ORION.', hi: 'कोर कक्ष खुला है। ORION का सामना करें।' } },
      {
        type: 'orion',
        tone: 'cold',
        text: { en: 'You have read enough. The core chamber is open. Come.', hi: 'आप काफ़ी पढ़ चुके हैं। कोर कक्ष खुला है। आइए।' },
      },
    ],
  },
  {
    id: 'core_near',
    trigger: { type: 'zone', rect: { x: 1066, y: 116, w: 478, h: 768 } },
    actions: [
      { type: 'objective', text: { en: 'Approach the core.', hi: 'कोर के पास जाएँ।' } },
      { type: 'orion', tone: 'cold', text: { en: 'Closer. I want to see you.', hi: 'और पास। मैं आपको देखना चाहता हूँ।' } },
    ],
  },
];

export default events;
