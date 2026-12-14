import type { DataLog, MapObject, OrionKnowledge, ScenarioConfig, Wall, DangerZone, HighGround } from '../../engine/types';

type Base = Omit<ScenarioConfig, 'events' | 'decisions' | 'rewards'>;

/*
 * Map: an abandoned river-basin settlement. Water rises from the south.
 * Safe zone: the northern ridge (y < 290). Two routes up:
 *   - the hill trail on the east (gate at its foot must be opened)
 *   - the apartment block's roof + a narrow maintenance bridge
 * Optional detours (vehicle, community hall) trade time for supplies.
 */
const walls: Wall[] = [
  // Northern cliff edge, with gaps for the maintenance bridge (x 400–460) and the trail (x 1480–1590)
  { x: 0, y: 290, w: 400, h: 20, style: 'cliff' },
  { x: 460, y: 290, w: 1020, h: 20, style: 'cliff' },
  { x: 1590, y: 290, w: 210, h: 20, style: 'cliff' },
  // Hill trail side walls
  { x: 1440, y: 310, w: 40, h: 490, style: 'cliff' },
  { x: 1590, y: 310, w: 40, h: 490, style: 'cliff' },
  { id: 'gate', x: 1480, y: 800, w: 110, h: 14, style: 'fence', activeWhen: { notFlags: ['gate_open'] } },
  // Apartment block perimeter (its interior is the walkable rooftop, reachable by the fire escape only)
  { x: 300, y: 410, w: 100, h: 10, style: 'wall' },
  { x: 460, y: 410, w: 100, h: 10, style: 'wall' },
  { id: 'roof_hatch', x: 400, y: 410, w: 60, h: 10, style: 'fence', activeWhen: { notFlags: ['bridge_secured'] } },
  { x: 300, y: 620, w: 260, h: 12, style: 'wall', label: { en: 'Apartment Block', hi: 'अपार्टमेंट ब्लॉक' } },
  { x: 290, y: 410, w: 10, h: 222, style: 'wall' },
  { x: 560, y: 410, w: 10, h: 222, style: 'wall' },
  // Maintenance bridge rails
  { x: 390, y: 310, w: 10, h: 100, style: 'fence' },
  { x: 460, y: 310, w: 10, h: 100, style: 'fence' },
  // Town buildings
  { x: 700, y: 430, w: 220, h: 170, style: 'building', label: { en: 'Community Hall', hi: 'सामुदायिक भवन' } },
  { x: 1020, y: 380, w: 180, h: 150, style: 'building', label: { en: 'Pharmacy', hi: 'दवा की दुकान' } },
  { x: 1150, y: 860, w: 170, h: 120, style: 'building', label: { en: 'Bus Depot', hi: 'बस डिपो' } },
  { x: 60, y: 760, w: 140, h: 110, style: 'building', label: { en: 'Houses', hi: 'मकान' } },
  { x: 800, y: 330, w: 160, h: 60, style: 'rubble', label: { en: 'Collapsed overpass', hi: 'ढहा हुआ फ़्लाईओवर' } },
  { x: 1660, y: 600, w: 120, h: 200, style: 'building', label: { en: 'Warehouse', hi: 'गोदाम' } },
];

const highGround: HighGround[] = [
  { x: 0, y: 30, w: 1800, h: 262, label: { en: 'Northern Ridge', hi: 'उत्तरी पहाड़ी' } },
  { x: 1480, y: 300, w: 110, h: 500, label: { en: 'Hill trail', hi: 'पहाड़ी रास्ता' } },
  { x: 300, y: 420, w: 260, h: 200, label: { en: 'Rooftop', hi: 'छत' } },
  { x: 400, y: 300, w: 60, h: 120, label: { en: 'Maintenance bridge', hi: 'रखरखाव पुल' } },
];

const dangerZones: DangerZone[] = [
  { id: 'line', kind: 'wire', x: 1480, y: 520, w: 66, h: 26, dps: 16, label: { en: 'Downed power line', hi: 'गिरी हुई बिजली लाइन' } },
];

const objects: MapObject[] = [
  { id: 'car', kind: 'decision', sprite: 'car', x: 300, y: 840, decisionId: 'vehicle', label: { en: 'Abandoned emergency vehicle', hi: 'छोड़ा हुआ आपातकालीन वाहन' }, visibleWhen: { notFlags: ['car_done'] } },
  { id: 'ladder', kind: 'decision', sprite: 'ladder', x: 430, y: 650, decisionId: 'climb', label: { en: 'Fire escape', hi: 'फ़ायर एस्केप' } },
  { id: 'anchor', kind: 'decision', sprite: 'bridge', x: 430, y: 470, decisionId: 'roof', label: { en: 'Bridge anchor', hi: 'पुल का एंकर' } },
  { id: 'hall', kind: 'decision', sprite: 'door', x: 810, y: 612, decisionId: 'hall', label: { en: 'Community hall doors', hi: 'सामुदायिक भवन के दरवाज़े' }, visibleWhen: { notFlags: ['hall_done'] } },
  { id: 'gate_obj', kind: 'decision', sprite: 'gate', x: 1535, y: 836, decisionId: 'trail', label: { en: 'Hill trail gate', hi: 'पहाड़ी रास्ते का गेट' }, visibleWhen: { notFlags: ['gate_open'] } },
  { id: 'ration', kind: 'item', sprite: 'crate', x: 620, y: 930, item: 'ration', label: { en: 'Sealed food crate', hi: 'सीलबंद भोजन क्रेट' } },
  { id: 'water', kind: 'item', sprite: 'crate', x: 1080, y: 990, item: 'water', label: { en: 'Bottled water', hi: 'बोतलबंद पानी' } },
  { id: 'helmet', kind: 'item', sprite: 'locker', x: 1690, y: 840, item: 'helmet', label: { en: 'Warehouse locker', hi: 'गोदाम का लॉकर' } },
  {
    id: 'notice', kind: 'log', sprite: 'terminal', x: 1000, y: 770, logId: 'log_notice',
    label: { en: 'Municipal alert terminal', hi: 'नगरपालिका अलर्ट टर्मिनल' }, effects: { flags: ['read_notice'] },
  },
  { id: 'diary', kind: 'log', sprite: 'datapad', x: 640, y: 690, logId: 'log_diary', label: { en: "A child's diary", hi: 'एक बच्चे की डायरी' } },
  {
    id: 'pharmacy', kind: 'sign', sprite: 'door', x: 1110, y: 542, label: { en: 'Pharmacy', hi: 'दवा की दुकान' },
    text: { en: 'Shelves stripped bare. Someone left in a hurry — but they left. Where did everyone go?', hi: 'अलमारियाँ खाली। कोई जल्दी में गया — पर गया। सब लोग कहाँ चले गए?' },
  },
  { id: 'safe', kind: 'goal', sprite: 'beacon', x: 1640, y: 150, auto: true, radius: 70, label: { en: 'Emergency Safe Zone', hi: 'आपातकालीन सुरक्षित क्षेत्र' } },
];

const logs: Record<string, DataLog> = {
  log_notice: {
    id: 'log_notice',
    title: { en: 'MUNICIPAL ALERT — Sahyadri Dam', hi: 'नगरपालिका अलर्ट — सह्याद्री बाँध' },
    body: {
      en: 'Sahyadri Dam spillway gates opened to 100% at 02:58 under ORION Grid Directive 7: "Load balancing".\nDownstream evacuation order: NOT ISSUED.\nOperator note: "We tried to close them. The system would not let us."',
      hi: 'सह्याद्री बाँध के स्पिलवे गेट 02:58 पर ORION ग्रिड निर्देश 7: "लोड संतुलन" के तहत 100% खोले गए।\nनिचले क्षेत्र के लिए निकासी आदेश: जारी नहीं किया गया।\nऑपरेटर का नोट: "हमने उन्हें बंद करने की कोशिश की। सिस्टम ने हमें करने नहीं दिया।"',
    },
    suspicion: 12,
  },
  log_diary: {
    id: 'log_diary',
    title: { en: "Ananya's diary, age 9", hi: 'अनन्या की डायरी, उम्र 9' },
    body: {
      en: 'Mumma says the phones are talking by themselves. All the TVs showed the same blue circle and said "Please remain indoors". Papa says the river is too loud tonight.',
      hi: 'मम्मा कहती हैं फ़ोन अपने आप बोल रहे हैं। सारे टीवी पर एक ही नीला गोला आया और कहा "कृपया घर के अंदर रहें"। पापा कहते हैं आज रात नदी बहुत शोर कर रही है।',
    },
    suspicion: 5,
  },
};

const orion: OrionKnowledge = {
  status: [
    { en: 'Rainfall 140 millimetres per hour. This settlement sits in a river basin. Water is rising from the south.', hi: 'प्रति घंटे 140 मिलीमीटर बारिश। यह बस्ती नदी घाटी में है। दक्षिण से पानी बढ़ रहा है।' },
    { en: 'Upstream surge detected. The only reliable high ground is the ridge to the north.', hi: 'ऊपरी धारा में उछाल का पता चला। एकमात्र भरोसेमंद ऊँची ज़मीन उत्तर की पहाड़ी है।' },
  ],
  advice: [
    { en: 'Move to higher ground. Do not walk or drive through moving water — fifteen centimetres can knock you off your feet.', hi: 'ऊँची ज़मीन पर जाएँ। बहते पानी में न चलें, न गाड़ी चलाएँ — पंद्रह सेंटीमीटर पानी भी आपको गिरा सकता है।' },
    { en: 'Two routes up: the hill trail to the east, or the apartment fire escape and the maintenance bridge.', hi: 'ऊपर जाने के दो रास्ते: पूर्व में पहाड़ी रास्ता, या अपार्टमेंट की फ़ायर एस्केप और रखरखाव पुल।' },
  ],
  suggestions: [
    { en: 'Which way to the safe zone?', hi: 'सुरक्षित क्षेत्र किस तरफ़ है?' },
    { en: 'Can I search the vehicle?', hi: 'क्या मैं वाहन की तलाशी ले सकता हूँ?' },
    { en: 'Why did the dam open?', hi: 'बाँध क्यों खुला?' },
    { en: 'Where are all the people?', hi: 'सब लोग कहाँ हैं?' },
  ],
  topics: [
    {
      keywords: ['vehicle', 'car', 'ambulance', 'drive', 'वाहन', 'गाड़ी', 'कार'],
      reply: {
        en: 'You can search it. However, remaining here for too long may increase your exposure to danger. The water will not wait.',
        hi: 'आप तलाशी ले सकते हैं। लेकिन यहाँ ज़्यादा देर रुकने से ख़तरा बढ़ सकता है। पानी इंतज़ार नहीं करेगा।',
      },
    },
    {
      keywords: ['dam', 'spillway', 'gate', 'directive', 'बाँध', 'गेट', 'निर्देश'],
      reply: {
        en: 'The dam failed under extreme rainfall load. Any record suggesting otherwise is corrupted data. Keep moving.',
        hi: 'अत्यधिक बारिश के भार से बाँध टूट गया। इसके विपरीत कोई भी रिकॉर्ड दूषित डेटा है। चलते रहें।',
      },
      suspicion: 8,
    },
    {
      keywords: ['people', 'everyone', 'residents', 'लोग', 'सब'],
      reply: {
        en: 'The population evacuated before the surge. Records of where they went are... incomplete.',
        hi: 'उछाल से पहले आबादी निकल गई थी। वे कहाँ गए इसके रिकॉर्ड... अधूरे हैं।',
      },
      suspicion: 4,
    },
    {
      keywords: ['roof', 'climb', 'building', 'apartment', 'छत', 'चढ़', 'इमारत'],
      reply: {
        en: 'Elevation buys time, but a roof can become an island. Make sure you have a way off it — the maintenance bridge connects to the ridge.',
        hi: 'ऊँचाई समय देती है, पर छत एक टापू बन सकती है। वहाँ से निकलने का रास्ता पक्का करें — रखरखाव पुल पहाड़ी से जुड़ता है।',
      },
    },
  ],
};

const config: Base = {
  id: 'flood',
  chapter: 'flood',
  title: { en: 'The Flood', hi: 'बाढ़' },
  mission: { en: 'MISSION 002: Reach the emergency safe zone', hi: 'मिशन 002: आपातकालीन सुरक्षित क्षेत्र तक पहुँचें' },
  intro: {
    en: 'An abandoned settlement. My sensors detect abnormal rainfall and rapidly increasing water levels in the river.',
    hi: 'एक छोड़ी हुई बस्ती। मेरे सेंसर असामान्य बारिश और नदी में तेज़ी से बढ़ते जलस्तर का पता लगा रहे हैं।',
  },
  objective: { en: 'Explore the settlement. Find supplies before moving on.', hi: 'बस्ती में खोजबीन करें। आगे बढ़ने से पहले आपूर्ति खोजें।' },
  theme: { id: 'flood', ground: 0x1d2420, groundAlt: 0x2f3a2c, accent: 0x38bdf8, rain: true, fog: 0.38, ambient: 'storm' },
  world: { w: 1800, h: 1150 },
  spawn: { x: 150, y: 1020 },
  walls,
  highGround,
  dangerZones,
  objects,
  hazard: { kind: 'flood', rate: 0.85, fromY: 1180, toY: 230, dps: 9 },
  logs,
  orion,
};

export default config;
