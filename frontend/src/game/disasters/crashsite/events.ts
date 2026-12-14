import type { ScenarioEvent } from '../../engine/types';

const events: ScenarioEvent[] = [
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
    when: { notFlags: ['system_active'] },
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
