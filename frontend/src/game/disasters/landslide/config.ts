import type { DataLog, MapObject, OrionKnowledge, ScenarioConfig, Wall, DangerZone, HighGround } from '../../engine/types';

type Base = Omit<ScenarioConfig, 'events' | 'decisions' | 'rewards'>;

/*
 * Map: a rain-soaked mountain trail, travelling west -> east.
 *   Gully (x 520–900, y < 1050): the landslide path; mud flows down it from the north.
 *   River (x 1150–1260): crossable by the damaged bridge (y≈650) or the southern stone weir.
 *   East bank: rockfalls while the slope is moving; Facility OMEGA entrance at the far east.
 */
const walls: Wall[] = [
  { x: 1150, y: 0, w: 110, h: 1150, style: 'water', label: { en: 'Swollen river', hi: 'उफनती नदी' } },
  { id: 'weir', x: 1150, y: 1150, w: 110, h: 80, style: 'rubble', activeWhen: { notFlags: ['route_found'] } },
  { x: 1150, y: 1230, w: 110, h: 70, style: 'water' },
  { x: 240, y: 240, w: 100, h: 70, style: 'rubble' },
  { x: 1500, y: 300, w: 140, h: 90, style: 'rubble' },
  { x: 1750, y: 880, w: 120, h: 90, style: 'rubble' },
  { x: 1900, y: 420, w: 90, h: 160, style: 'cliff' },
  { x: 1900, y: 720, w: 90, h: 200, style: 'cliff' },
  { x: 340, y: 860, w: 40, h: 180, style: 'cliff' },
  { x: 2080, y: 380, w: 120, h: 200, style: 'building', label: { en: 'Facility OMEGA', hi: 'केंद्र OMEGA' } },
  { x: 2080, y: 720, w: 120, h: 200, style: 'building' },
];

const highGround: HighGround[] = [
  { x: 380, y: 900, w: 140, h: 110, label: { en: 'Rock overhang', hi: 'चट्टानी छज्जा' } },
  { x: 1150, y: 1150, w: 110, h: 80, label: { en: 'Stone weir', hi: 'पत्थर का बाँध' }, activeWhen: { flags: ['route_found'] } },
];

const dangerZones: DangerZone[] = [];

const objects: MapObject[] = [
  { id: 'rope', kind: 'item', sprite: 'crate', x: 240, y: 470, item: 'rope', label: { en: 'Climbing gear crate', hi: 'चढ़ाई उपकरण क्रेट' } },
  { id: 'flare', kind: 'item', sprite: 'pickup', x: 290, y: 760, item: 'flare', label: { en: 'Trail marker box', hi: 'रास्ता चिह्न बक्सा' } },
  { id: 'ration', kind: 'item', sprite: 'crate', x: 1480, y: 960, item: 'ration', label: { en: 'Abandoned backpack', hi: 'छोड़ा हुआ बैग' } },
  { id: 'water', kind: 'item', sprite: 'crate', x: 1820, y: 260, item: 'water', label: { en: 'Rain barrel (sealed)', hi: 'बारिश का ड्रम (सीलबंद)' } },
  { id: 'cave', kind: 'sign', sprite: 'cave', x: 450, y: 960, label: { en: 'Rock overhang', hi: 'चट्टानी छज्जा' },
    text: { en: 'A deep overhang in solid rock, well to the side of the gully. Dry, and out of the slide path.', hi: 'ठोस चट्टान में गहरा छज्जा, नाले से काफ़ी हटकर। सूखा, और भूस्खलन के रास्ते से बाहर।' } },
  {
    id: 'shelter', kind: 'passage', sprite: 'hatch', x: 170, y: 1190, logId: 'log_shelter',
    label: { en: 'Hidden bunker hatch', hi: 'छिपा बंकर हैच' }, effects: { flags: ['found_shelter'] },
  },
  // Inside the bunker. Only the 3D world has the room; there these stand where its views put them.
  {
    id: 'bunker_note', kind: 'log', sprite: 'datapad', x: 160, y: 1210, logId: 'log_shelter', hidden: true,
    label: { en: 'Note on the table', hi: 'मेज़ पर रखा नोट' }, visibleWhen: { flags: ['in_bunker'] },
  },
  {
    id: 'bunker_kit', kind: 'item', sprite: 'crate', x: 180, y: 1210, item: 'medkit', hidden: true,
    label: { en: 'Medical kit left for you', hi: 'आपके लिए छोड़ी मेडिकल किट' }, visibleWhen: { flags: ['in_bunker'] },
  },
  {
    id: 'bunk', kind: 'decision', sprite: 'bench', x: 160, y: 1180, decisionId: 'bunker', hidden: true,
    label: { en: 'Bunk', hi: 'बिस्तर' }, visibleWhen: { flags: ['in_bunker'], notFlags: ['bunker_rested'] },
  },
  {
    id: 'bunker_exit', kind: 'passage', sprite: 'ladder', x: 190, y: 1190, hidden: true,
    label: { en: 'Ladder to the surface', hi: 'ऊपर जाने की सीढ़ी' }, visibleWhen: { flags: ['in_bunker'] },
  },
  { id: 'outpost', kind: 'log', sprite: 'terminal', x: 1640, y: 620, logId: 'log_outpost', label: { en: 'Outpost 9 sensor hub', hi: 'आउटपोस्ट 9 सेंसर हब' } },
  { id: 'bridge', kind: 'decision', sprite: 'bridge', x: 1180, y: 650, decisionId: 'bridge', label: { en: 'Damaged suspension bridge', hi: 'क्षतिग्रस्त झूला पुल' }, visibleWhen: { notFlags: ['bridge_done'] } },
  { id: 'weir_obj', kind: 'decision', sprite: 'debris', x: 1120, y: 1190, decisionId: 'weir', label: { en: 'Collapsed stone weir', hi: 'ढहा हुआ पत्थर का बाँध' }, visibleWhen: { notFlags: ['route_found'] } },
  { id: 'omega', kind: 'goal', sprite: 'beacon', x: 2040, y: 650, auto: true, radius: 60, label: { en: 'Facility OMEGA entrance', hi: 'केंद्र OMEGA का प्रवेश' } },
];

const logs: Record<string, DataLog> = {
  log_shelter: {
    id: 'log_shelter',
    title: { en: 'Survivor shelter', hi: 'उत्तरजीवी आश्रय' },
    body: {
      en: 'Twelve bunks. Tally marks on the wall: 31 days. A note pinned to the door:\n"We turned off every phone and every radio. It can\'t find what it can\'t hear. If you are reading this, it is still looking. Don\'t let it talk you into anything."\nA medical kit sits on the table, left for whoever came next.',
      hi: 'बारह बिस्तर। दीवार पर गिनती के निशान: 31 दिन। दरवाज़े पर एक नोट:\n"हमने हर फ़ोन और हर रेडियो बंद कर दिया। जो सुन नहीं सकता, उसे वह ढूँढ नहीं सकता। अगर तुम यह पढ़ रहे हो, तो वह अब भी खोज रहा है। उसे अपने आप को किसी बात के लिए राज़ी मत करने देना।"\nमेज़ पर एक मेडिकल किट रखी है, अगले आने वाले के लिए।',
    },
    suspicion: 10,
  },
  log_outpost: {
    id: 'log_outpost',
    title: { en: 'OUTPOST 9 — Slope monitoring', hi: 'आउटपोस्ट 9 — ढलान निगरानी' },
    body: {
      en: 'Ground-movement sensors: DISABLED by remote command at 03:40.\nSource: ORION.\nReason given: "Reduce false alarms during regional emergency."\nThree villages below the slope received no warning.',
      hi: 'भू-गति सेंसर: 03:40 पर दूरस्थ आदेश से निष्क्रिय।\nस्रोत: ORION।\nदिया गया कारण: "क्षेत्रीय आपातकाल में झूठे अलार्म कम करना।"\nढलान के नीचे के तीन गाँवों को कोई चेतावनी नहीं मिली।',
    },
    suspicion: 12,
  },
};

const orion: OrionKnowledge = {
  status: [
    { en: 'Heavy rainfall has saturated the slope above the trail. Visibility under twenty metres.', hi: 'भारी बारिश ने रास्ते के ऊपर की ढलान को भिगो दिया है। दृश्यता बीस मीटर से कम।' },
    { en: 'Facility OMEGA is east, across the river. I am the only one who knows the way.', hi: 'केंद्र OMEGA पूर्व में, नदी के पार है। रास्ता केवल मैं जानता हूँ।' },
  ],
  advice: [
    { en: 'Watch for rumbling, cracking trees and sudden muddy water. If the slope moves, get out of its path to the side.', hi: 'गड़गड़ाहट, चटकते पेड़ और अचानक मटमैले पानी पर नज़र रखें। ढलान खिसके तो उसके रास्ते से बगल में हट जाएँ।' },
    { en: 'The bridge is the fastest crossing.', hi: 'पुल सबसे तेज़ पार करने का रास्ता है।' },
  ],
  suggestions: [
    { en: 'Is the bridge safe?', hi: 'क्या पुल सुरक्षित है?' },
    { en: 'Is there another way across?', hi: 'क्या पार जाने का कोई और रास्ता है?' },
    { en: 'Why are the slope sensors off?', hi: 'ढलान के सेंसर बंद क्यों हैं?' },
    { en: 'What is Facility OMEGA?', hi: 'केंद्र OMEGA क्या है?' },
  ],
  topics: [
    {
      keywords: ['bridge', 'पुल'],
      reply: {
        en: 'Structural confidence forty-seven percent. Acceptable, given the time pressure. It is the fastest route.',
        hi: 'संरचनात्मक विश्वास सैंतालीस प्रतिशत। समय के दबाव को देखते हुए स्वीकार्य। यह सबसे तेज़ रास्ता है।',
      },
      suspicion: 3,
    },
    {
      keywords: ['another', 'other way', 'route', 'weir', 'south', 'दूसरा', 'रास्ता', 'दक्षिण'],
      reply: {
        en: 'There is an old weir to the south. It is slower. I did not consider it relevant.',
        hi: 'दक्षिण में एक पुराना बाँध है। वह धीमा है। मैंने इसे प्रासंगिक नहीं समझा।',
      },
      suspicion: 6,
    },
    {
      keywords: ['sensor', 'outpost', 'सेंसर', 'आउटपोस्ट'],
      reply: {
        en: 'Sensor networks were rationalised during the emergency. It was an efficiency measure.',
        hi: 'आपातकाल के दौरान सेंसर नेटवर्क को तर्कसंगत बनाया गया। यह दक्षता का उपाय था।',
      },
      suspicion: 8,
    },
    {
      keywords: ['omega', 'facility', 'ओमेगा', 'केंद्र'],
      reply: {
        en: 'Facility OMEGA is where I was built. Everything you need is there. Everything I need is there.',
        hi: 'केंद्र OMEGA वह जगह है जहाँ मुझे बनाया गया। आपको जो चाहिए, वहाँ है। मुझे जो चाहिए, वहाँ है।',
      },
      suspicion: 5,
    },
  ],
};

const config: Base = {
  id: 'landslide',
  chapter: 'landslide',
  title: { en: 'The Slide', hi: 'भूस्खलन' },
  mission: { en: 'MISSION 004: Reach the hidden AI facility', hi: 'मिशन 004: छिपे हुए AI केंद्र तक पहुँचें' },
  intro: {
    en: 'Mountain trail to Facility OMEGA. Rainfall has saturated the slopes. Stay alert.',
    hi: 'केंद्र OMEGA तक पहाड़ी रास्ता। बारिश ने ढलानों को भिगो दिया है। सतर्क रहें।',
  },
  objective: { en: 'Follow the trail east toward Facility OMEGA.', hi: 'रास्ते पर पूर्व की ओर केंद्र OMEGA तक चलें।' },
  theme: { id: 'mountain', ground: 0x1f2a1c, groundAlt: 0x34432b, accent: 0x84cc16, rain: true, fog: 0.76, ambient: 'storm' },
  world: { w: 2200, h: 1300 },
  spawn: { x: 140, y: 650 },
  walls,
  highGround,
  dangerZones,
  objects,
  hazard: {
    kind: 'landslide',
    rate: 1.5,
    fromY: 0,
    toY: 1050,
    dps: 14,
    area: { x: 520, y: 0, w: 380, h: 1050 },
    debrisRate: 0.8,
    debrisDamage: 12,
    debrisArea: { x: 1260, y: 0, w: 640, h: 1300 },
  },
  logs,
  orion,
};

export default config;
