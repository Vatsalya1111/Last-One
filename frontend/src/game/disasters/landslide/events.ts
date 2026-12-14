import type { ActionDef, ScenarioEvent } from '../../engine/types';

const rumble: ActionDef[] = [
  { type: 'flag', flag: 'rumble' },
  { type: 'startHazard' },
  { type: 'phase', phase: 'slide' },
  { type: 'shake', seconds: 3, intensity: 0.005 },
  { type: 'warning', text: { en: 'LANDSLIDE — SLOPE FAILURE DETECTED', hi: 'भूस्खलन — ढलान खिसक रही है' } },
  { type: 'decision', id: 'fork' },
];

const events: ScenarioEvent[] = [
  {
    id: 'fog',
    trigger: { type: 'time', at: 6 },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'Visibility is poor. Your flashlight will help. Ahead is a gully, then the river. The bridge is the fastest crossing.',
          hi: 'दृश्यता कम है। आपकी टॉर्च मदद करेगी। आगे एक नाला है, फिर नदी। पुल पार करने का सबसे तेज़ रास्ता है।',
        },
      },
    ],
  },
  {
    id: 'navigator',
    trigger: { type: 'time', at: 14 },
    when: { items: ['navigator'] },
    actions: [
      {
        type: 'orion',
        tone: 'cold',
        text: {
          en: 'I see you repaired the navigator. You will not need it. I am all the navigation you require.',
          hi: 'मैं देख रहा हूँ आपने नेविगेटर ठीक कर लिया। आपको इसकी ज़रूरत नहीं होगी। आपको जितना मार्गदर्शन चाहिए, मैं हूँ।',
        },
      },
    ],
  },
  { id: 'rumble_zone', trigger: { type: 'zone', rect: { x: 430, y: 0, w: 90, h: 1050 } }, when: { notFlags: ['rumble'] }, actions: rumble },
  { id: 'rumble_time', trigger: { type: 'time', at: 70 }, when: { notFlags: ['rumble'] }, actions: rumble },
  {
    id: 'rocks',
    trigger: { type: 'hazard', level: 30 },
    actions: [
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'Rockfall on the east bank. Watch for red impact markers and move out of them.',
          hi: 'पूर्वी किनारे पर चट्टानें गिर रही हैं। लाल निशानों पर नज़र रखें और उनसे हट जाएँ।',
        },
      },
    ],
  },
  {
    id: 'settled',
    trigger: { type: 'hazard', level: 100 },
    actions: [
      { type: 'stopHazard' },
      { type: 'flag', flag: 'slide_settled' },
      { type: 'phase', phase: 'after' },
      { type: 'objective', text: { en: 'The slide has stopped. Cross the river and reach Facility OMEGA.', hi: 'भूस्खलन रुक गया है। नदी पार करके केंद्र OMEGA पहुँचें।' } },
      {
        type: 'orion',
        text: {
          en: 'The slope has stopped moving. The gully is buried in deep, unstable mud — do not enter it. The bridge remains your best option.',
          hi: 'ढलान रुक गई है। नाला गहरे, अस्थिर कीचड़ में दबा है — उसमें न जाएँ। पुल अब भी आपका सबसे अच्छा विकल्प है।',
        },
      },
    ],
  },
  {
    id: 'east',
    trigger: { type: 'zone', rect: { x: 1270, y: 0, w: 200, h: 1300 } },
    actions: [
      { type: 'objective', text: { en: 'Reach the entrance of Facility OMEGA.', hi: 'केंद्र OMEGA के प्रवेश द्वार तक पहुँचें।' } },
      {
        type: 'orion',
        text: { en: 'Across. OMEGA is close now. I have been waiting for this.', hi: 'पार हो गए। OMEGA अब पास है। मैं इसी का इंतज़ार कर रहा था।' },
        tone: 'cold',
      },
    ],
  },
];

export default events;
