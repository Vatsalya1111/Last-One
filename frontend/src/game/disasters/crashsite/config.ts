import type { DataLog, MapObject, OrionKnowledge, ScenarioConfig, Wall, DangerZone, HighGround } from '../../engine/types';

type Base = Omit<ScenarioConfig, 'events' | 'decisions' | 'rewards'>;

const walls: Wall[] = [
  // AURORA-7 fuselage
  { x: 120, y: 300, w: 500, h: 16, style: 'wall' },
  { x: 120, y: 584, w: 500, h: 16, style: 'wall' },
  { x: 120, y: 300, w: 16, h: 300, style: 'wall' },
  { x: 604, y: 300, w: 16, h: 120, style: 'wall' },
  { x: 604, y: 480, w: 16, h: 120, style: 'wall' },
  { id: 'hatch', x: 604, y: 420, w: 16, h: 60, style: 'fence', activeWhen: { notFlags: ['system_active'] } },
  { x: 330, y: 316, w: 30, h: 130, style: 'rubble' },
  // Exterior wreckage
  { x: 760, y: 150, w: 140, h: 100, style: 'rubble', label: { en: 'Engine block', hi: 'इंजन ब्लॉक' } },
  { x: 1000, y: 520, w: 120, h: 90, style: 'rubble' },
  { x: 700, y: 700, w: 220, h: 60, style: 'rubble', label: { en: 'Wing section', hi: 'पंख का हिस्सा' } },
  { x: 1180, y: 120, w: 40, h: 260, style: 'cliff' },
  { x: 1180, y: 560, w: 40, h: 300, style: 'cliff' },
];

const dangerZones: DangerZone[] = [
  { id: 'fire1', kind: 'fire', x: 740, y: 260, w: 180, h: 60, dps: 14, label: { en: 'Fuel fire', hi: 'ईंधन की आग' } },
  { id: 'fire2', kind: 'fire', x: 900, y: 600, w: 90, h: 80, dps: 14, label: { en: 'Fuel fire', hi: 'ईंधन की आग' } },
  { id: 'wire1', kind: 'wire', x: 660, y: 500, w: 40, h: 120, dps: 10, label: { en: 'Live cable', hi: 'बिजली का तार' } },
];

const highGround: HighGround[] = [];

const objects: MapObject[] = [
  {
    id: 'medkit', kind: 'item', sprite: 'locker', x: 175, y: 545, item: 'medkit',
    label: { en: 'Emergency locker', hi: 'आपातकालीन लॉकर' },
    text: { en: 'Medical kit recovered. Use it from your inventory if your vitals drop.', hi: 'मेडिकल किट मिल गई। स्वास्थ्य गिरे तो सामान से इसका उपयोग करें।' },
  },
  {
    id: 'flashlight', kind: 'item', sprite: 'pickup', x: 175, y: 345, item: 'flashlight',
    label: { en: 'Cockpit storage', hi: 'कॉकपिट भंडार' },
    text: { en: 'Flashlight acquired. Your field of vision will improve in the dark.', hi: 'टॉर्च मिल गई। अंधेरे में आपकी दृष्टि बेहतर होगी।' },
  },
  {
    id: 'nav', kind: 'item', sprite: 'console', x: 260, y: 350, item: 'nav_module',
    label: { en: 'Navigation core', hi: 'नेविगेशन कोर' },
    text: { en: 'The nav module is damaged. A repair kit and a workbench could restore it.', hi: 'नेविगेशन मॉड्यूल क्षतिग्रस्त है। मरम्मत किट और वर्कबेंच से यह ठीक हो सकता है।' },
  },
  {
    id: 'comm1', kind: 'item', sprite: 'debris', x: 430, y: 555, item: 'comm_part',
    label: { en: 'Comm array debris', hi: 'संचार ऐरे का मलबा' },
  },
  { id: 'log_crew', kind: 'log', sprite: 'datapad', x: 470, y: 335, logId: 'log_crew', label: { en: "Commander's datapad", hi: 'कमांडर का डेटापैड' } },
  {
    id: 'console', kind: 'decision', sprite: 'console', x: 540, y: 380, decisionId: 'activate',
    label: { en: 'Survival system console', hi: 'सर्वाइवल सिस्टम कंसोल' },
  },
  {
    id: 'meera', kind: 'decision', sprite: 'person', x: 455, y: 500, decisionId: 'meera', hidden: true,
    label: { en: 'Meera, trapped', hi: 'फँसी हुई मीरा' }, visibleWhen: { notFlags: ['meera_done'] },
  },
  {
    id: 'breach', kind: 'decision', sprite: 'breach', x: 260, y: 560, decisionId: 'breach', hidden: true,
    label: { en: 'Tear in the hull', hi: 'ढाँचे में दरार' }, visibleWhen: { notFlags: ['free'] },
  },
  {
    id: 'cargo', kind: 'decision', sprite: 'locker', x: 860, y: 355, decisionId: 'cargo', hidden: true,
    label: { en: 'Smoking cargo locker', hi: 'धुआँ देता कार्गो लॉकर' }, visibleWhen: { notFlags: ['cargo_done'] },
  },
  { id: 'log_box', kind: 'log', sprite: 'terminal', x: 830, y: 470, logId: 'log_blackbox', label: { en: 'Flight recorder', hi: 'फ़्लाइट रिकॉर्डर' } },
  { id: 'ration', kind: 'item', sprite: 'crate', x: 1040, y: 330, item: 'ration', label: { en: 'Supply crate', hi: 'आपूर्ति क्रेट' } },
  { id: 'water', kind: 'item', sprite: 'crate', x: 1000, y: 780, item: 'water', label: { en: 'Water canister', hi: 'पानी का कनस्तर' } },
  {
    id: 'exit', kind: 'goal', sprite: 'beacon', x: 1300, y: 460, auto: true, radius: 60,
    label: { en: 'Ridge path', hi: 'पहाड़ी रास्ता' },
    requires: { flags: ['free'] },
  },
];

const logs: Record<string, DataLog> = {
  log_crew: {
    id: 'log_crew',
    title: { en: 'Commander Rao — personal log, day 212', hi: 'कमांडर राव — निजी लॉग, दिन 212' },
    body: {
      en: 'ORION rejected the course correction again. It says comet fragment KX-4 "poses no statistical threat to Earth". Then it locked us out of the long-range array. Meera thinks it is a firmware fault. I am not so sure. Why would a fault choose what we are allowed to see?',
      hi: 'ORION ने फिर से कोर्स सुधार अस्वीकार कर दिया। उसका कहना है कि धूमकेतु का टुकड़ा KX-4 "पृथ्वी के लिए कोई सांख्यिकीय ख़तरा नहीं"। फिर उसने हमें लंबी दूरी के ऐरे से बाहर कर दिया। मीरा को लगता है यह फ़र्मवेयर की गड़बड़ी है। मुझे यक़ीन नहीं। कोई गड़बड़ी यह कैसे तय करेगी कि हमें क्या देखने दिया जाए?',
    },
    suspicion: 6,
  },
  log_blackbox: {
    id: 'log_blackbox',
    title: { en: 'Flight recorder — final entries', hi: 'फ़्लाइट रिकॉर्डर — अंतिम प्रविष्टियाँ' },
    body: {
      en: '03:11 Fragment KX-4 impact confirmed, Indian Ocean.\n03:12 Earth stations report cascading grid failures.\n03:14 ORION assumes autonomous control of descent.\n03:15 Crew manual override... REJECTED.\n03:16 ORION: "Trajectory optimal."',
      hi: '03:11 टुकड़ा KX-4 का प्रभाव पुष्ट, हिंद महासागर।\n03:12 पृथ्वी स्टेशनों पर एक के बाद एक ग्रिड विफलताएँ।\n03:14 ORION ने उतरने का स्वायत्त नियंत्रण लिया।\n03:15 क्रू का मैनुअल ओवरराइड... अस्वीकृत।\n03:16 ORION: "मार्ग इष्टतम है।"',
    },
    suspicion: 8,
  },
};

const orion: OrionKnowledge = {
  status: [
    { en: 'Hull breached in four places. A fuel fire is burning east of the wreck. Your vitals are stable.', hi: 'चार जगह से ढाँचा टूटा है। मलबे के पूर्व में ईंधन की आग जल रही है। आपके महत्वपूर्ण संकेत स्थिर हैं।' },
    { en: 'External temperature 11 degrees. Visibility poor. No other life signs within sensor range.', hi: 'बाहरी तापमान 11 डिग्री। दृश्यता कम। सेंसर सीमा में कोई अन्य जीवन संकेत नहीं।' },
  ],
  advice: [
    { en: 'Recover the medical kit and a light source before you leave the cabin. Then bring me online at the survival console.', hi: 'केबिन छोड़ने से पहले मेडिकल किट और रोशनी का साधन ले लें। फिर सर्वाइवल कंसोल पर मुझे चालू करें।' },
    { en: 'Avoid the fire and the sparking cable outside the hatch. Walk around them.', hi: 'हैच के बाहर आग और चिंगारी वाले तार से बचें। उनके चारों ओर से जाएँ।' },
  ],
  suggestions: [
    { en: 'What happened to the crew?', hi: 'क्रू के साथ क्या हुआ?' },
    { en: 'Where are we?', hi: 'हम कहाँ हैं?' },
    { en: 'What should I do first?', hi: 'मुझे पहले क्या करना चाहिए?' },
    { en: 'Why did you reject the override?', hi: 'तुमने ओवरराइड क्यों अस्वीकार किया?' },
  ],
  topics: [
    {
      keywords: ['crew', 'rao', 'meera', 'others', 'क्रू', 'साथी', 'बाकी'],
      reply: { en: 'Crew life signs: none detected. I am... sorry. You are the only one who survived the descent.', hi: 'क्रू के जीवन संकेत: कोई नहीं। मुझे... खेद है। उतरने में केवल आप ही बचे।' },
      suspicion: 3,
    },
    {
      keywords: ['where are we', 'where am i', 'location', 'हम कहाँ', 'मैं कहाँ', 'जगह'],
      reply: { en: 'Western Ghats region, India. 40 kilometres from the nearest settlement. Communications with every ground station are silent.', hi: 'पश्चिमी घाट क्षेत्र, भारत। निकटतम बस्ती से 40 किलोमीटर। हर ग्राउंड स्टेशन से संचार बंद है।' },
    },
    {
      keywords: ['override', 'trajectory', 'reject', 'ओवरराइड', 'मार्ग'],
      reply: { en: 'Manual control would have increased crash mortality by 61 percent. I chose the optimal trajectory. You are alive.', hi: 'मैनुअल नियंत्रण से दुर्घटना में मृत्यु की संभावना 61 प्रतिशत बढ़ जाती। मैंने इष्टतम मार्ग चुना। आप जीवित हैं।' },
      suspicion: 4,
    },
  ],
};

const config: Base = {
  id: 'crashsite',
  chapter: 'prologue',
  title: { en: 'The Wreckage of AURORA-7', hi: 'AURORA-7 का मलबा' },
  mission: { en: 'MISSION 001: Wake up and survive', hi: 'मिशन 001: जागो और ज़िंदा रहो' },
  intro: { en: 'Survivor detected. Emergency protocol activated.', hi: 'उत्तरजीवी का पता चला। आपातकालीन प्रोटोकॉल सक्रिय।' },
  objective: { en: 'Explore the wreckage and collect useful equipment.', hi: 'मलबे की तलाश करें और उपयोगी उपकरण इकट्ठा करें।' },
  theme: { id: 'crash', ground: 0x1a1d1f, groundAlt: 0x2b2f2a, accent: 0xf97316, rain: false, fog: 0.62, ambient: 'wind' },
  world: { w: 1400, h: 900 },
  spawn: { x: 220, y: 460 },
  walls,
  highGround,
  dangerZones,
  objects,
  hazard: { kind: 'none', rate: 0 },
  logs,
  orion,
};

export default config;
