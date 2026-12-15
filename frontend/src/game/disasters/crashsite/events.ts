import type { ScenarioEvent } from '../../engine/types';

const events: ScenarioEvent[] = [
  {
    id: 'hear_meera',
    trigger: { type: 'zone', rect: { x: 365, y: 316, w: 239, h: 268 } },
    when: { notFlags: ['meera_done'] },
    actions: [
      { type: 'objective', text: { en: 'Someone is calling. Find them.', hi: 'कोई पुकार रहा है। उसे ढूँढें।' } },
    ],
  },
  {
    id: 'after_meera',
    trigger: { type: 'flag', flag: 'meera_done' },
    when: { notFlags: ['free'] },
    actions: [{ type: 'objective', text: { en: 'Get out of the wreck: power the console for the hatch, or find another gap.', hi: 'मलबे से निकलें: हैच के लिए कंसोल चालू करें, या कोई और दरार ढूँढें।' } }],
  },
  {
    id: 'breach_used',
    trigger: { type: 'flag', flag: 'breach_out' },
    actions: [
      { type: 'objective', text: { en: 'Head east to the ridge path. Search the wreckage if you dare.', hi: 'पूर्व में पहाड़ी रास्ते की ओर जाएँ। हिम्मत हो तो मलबा खंगालें।' } },
      {
        type: 'orion',
        tone: 'cold',
        text: { en: 'You left without switching me on. I am still in your wrist unit. I will do what I can with what you allow me.', hi: 'आप मुझे चालू किए बिना निकल गए। मैं अब भी आपकी कलाई के यंत्र में हूँ। आप जितना करने देंगे, उतना करूँगा।' },
      },
    ],
  },
  {
    id: 'wake2',
    trigger: { type: 'time', at: 5 },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'Your spacecraft has crashed. I am unable to establish communication with the remaining crew.',
          hi: 'आपका अंतरिक्ष यान दुर्घटनाग्रस्त हो गया है। मैं बाकी क्रू से संपर्क स्थापित नहीं कर पा रहा।',
        },
      },
    ],
  },
  {
    id: 'wake3',
    trigger: { type: 'time', at: 11 },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'Stay calm. We need to assess your surroundings. Search the cabin, then activate the survival console.',
          hi: 'शांत रहें। हमें आपके आसपास का आकलन करना होगा। केबिन की तलाशी लें, फिर सर्वाइवल कंसोल सक्रिय करें।',
        },
      },
    ],
  },
  {
    id: 'hint_console',
    trigger: { type: 'time', at: 50 },
    when: { notFlags: ['free'] },
    actions: [
      {
        type: 'objective',
        text: { en: 'Activate the survival system console (orange marker).', hi: 'सर्वाइवल सिस्टम कंसोल सक्रिय करें (नारंगी निशान)।' },
      },
    ],
  },
  {
    id: 'activated',
    trigger: { type: 'flag', flag: 'system_active' },
    actions: [
      { type: 'objective', text: { en: 'Leave the crash site — head east to the ridge path.', hi: 'दुर्घटना स्थल छोड़ें — पूर्व की ओर पहाड़ी रास्ते पर जाएँ।' } },
      {
        type: 'orion',
        text: {
          en: 'Survival system online. Hatch released. I am detecting a settlement to the east. We should move before the weather turns.',
          hi: 'सर्वाइवल सिस्टम चालू। हैच खुल गया। पूर्व में एक बस्ती का पता चल रहा है। मौसम बिगड़ने से पहले हमें चलना चाहिए।',
        },
      },
    ],
  },
  {
    id: 'outside',
    trigger: { type: 'zone', rect: { x: 625, y: 300, w: 120, h: 300 } },
    actions: [
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'Careful. Burning fuel and a live cable ahead. Do not walk through them — go around.',
          hi: 'सावधान। आगे जलता ईंधन और बिजली का तार है। उनके बीच से न जाएँ — घूमकर जाएँ।',
        },
      },
    ],
  },
];

export default events;
