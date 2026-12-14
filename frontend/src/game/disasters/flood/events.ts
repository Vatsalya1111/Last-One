import type { ScenarioEvent } from '../../engine/types';

const events: ScenarioEvent[] = [
  {
    id: 'rain',
    trigger: { type: 'time', at: 6 },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'Rainfall 140 millimetres per hour and rising. Collect what you can quickly — I do not like these readings.',
          hi: 'प्रति घंटे 140 मिलीमीटर बारिश, और बढ़ रही है। जो मिले जल्दी इकट्ठा करें — ये रीडिंग मुझे ठीक नहीं लग रहीं।',
        },
      },
    ],
  },
  {
    id: 'surge',
    trigger: { type: 'time', at: 24 },
    actions: [
      { type: 'warning', text: { en: 'FLASH FLOOD WARNING — water levels rising rapidly', hi: 'अचानक बाढ़ की चेतावनी — जलस्तर तेज़ी से बढ़ रहा है' } },
      { type: 'startHazard' },
      { type: 'phase', phase: 'flood' },
      { type: 'objective', text: { en: 'Reach the Emergency Safe Zone on the northern ridge.', hi: 'उत्तरी पहाड़ी पर आपातकालीन सुरक्षित क्षेत्र तक पहुँचें।' } },
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'Upstream surge! Reach high ground now. The main road north is blocked — I see a hill trail to the east and a fire escape on the apartment block.',
          hi: 'ऊपरी धारा में उछाल! तुरंत ऊँची ज़मीन पर पहुँचें। उत्तर की मुख्य सड़क बंद है — पूर्व में पहाड़ी रास्ता और अपार्टमेंट ब्लॉक पर फ़ायर एस्केप दिख रहा है।',
        },
      },
    ],
  },
  {
    id: 'half',
    trigger: { type: 'hazard', level: 45 },
    actions: [
      {
        type: 'orion',
        tone: 'warn',
        text: { en: 'Water is chest-high in the lower streets. Do not enter moving water.', hi: 'निचली गलियों में पानी छाती तक है। बहते पानी में न जाएँ।' },
      },
    ],
  },
  {
    id: 'critical',
    trigger: { type: 'hazard', level: 75 },
    actions: [{ type: 'warning', text: { en: 'CRITICAL FLOOD LEVEL', hi: 'गंभीर बाढ़ स्तर' } }],
  },
  {
    id: 'notice_read',
    trigger: { type: 'flag', flag: 'read_notice' },
    actions: [
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'That notice is corrupted. The dam failed due to rainfall load. There is no time for this — keep moving.',
          hi: 'वह सूचना दूषित है। बारिश के भार से बाँध टूटा। इसके लिए समय नहीं है — चलते रहें।',
        },
      },
    ],
  },
  {
    id: 'trail',
    trigger: { type: 'zone', rect: { x: 1480, y: 560, w: 110, h: 240 } },
    actions: [
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'Downed power line ahead. Keep your distance — water and electricity are a lethal combination.',
          hi: 'आगे बिजली की लाइन गिरी है। दूरी बनाए रखें — पानी और बिजली जानलेवा मेल है।',
        },
      },
    ],
  },
  {
    id: 'roof_arrive',
    trigger: { type: 'flag', flag: 'chose:climb:up' },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'Rooftop secure for now. But a roof can become an island. Use the bridge anchor to reach the ridge.',
          hi: 'अभी छत सुरक्षित है। पर छत एक टापू बन सकती है। पहाड़ी तक पहुँचने के लिए पुल एंकर का उपयोग करें।',
        },
      },
    ],
  },
  {
    id: 'ridge',
    trigger: { type: 'zone', rect: { x: 0, y: 30, w: 1800, h: 255 } },
    actions: [
      {
        type: 'orion',
        text: { en: 'You made it above the flood line. The safe zone beacon is just ahead.', hi: 'आप बाढ़ रेखा से ऊपर पहुँच गए। सुरक्षित क्षेत्र का बीकन ठीक आगे है।' },
      },
    ],
  },
];

export default events;
