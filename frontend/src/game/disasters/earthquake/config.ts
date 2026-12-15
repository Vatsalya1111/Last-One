import type { DataLog, MapObject, OrionKnowledge, ScenarioConfig, Wall, DangerZone, HighGround } from '../../engine/types';

type Base = Omit<ScenarioConfig, 'events' | 'decisions' | 'rewards'>;

/*
 * Map: Seismic Research Station 4 (x < 1250) and its courtyard (x > 1250).
 * Rooms: West lobby | Lab (windows on the north wall) | East wing (workbench, exit).
 * The quake strikes after ~45 s or when the player enters the east wing.
 */
const walls: Wall[] = [
  // Outer shell
  { x: 40, y: 100, w: 1210, h: 16, style: 'wall' },
  { x: 40, y: 884, w: 1210, h: 16, style: 'wall' },
  { x: 40, y: 100, w: 16, h: 800, style: 'wall' },
  { x: 1234, y: 100, w: 16, h: 360, style: 'wall' },
  { x: 1234, y: 540, w: 16, h: 360, style: 'wall' },
  { id: 'exit_block', x: 1234, y: 460, w: 16, h: 80, style: 'rubble', activeWhen: { notFlags: ['exit_clear'] } },
  // Lab windows (north wall)
  { x: 470, y: 104, w: 340, h: 10, style: 'glass', label: { en: 'Observation windows', hi: 'अवलोकन खिड़कियाँ' } },
  // Interior partitions
  { x: 420, y: 116, w: 16, h: 300, style: 'wall' },
  { x: 420, y: 560, w: 16, h: 324, style: 'wall' },
  { x: 840, y: 116, w: 16, h: 240, style: 'wall' },
  { x: 840, y: 460, w: 16, h: 424, style: 'wall' },
  // Fallen debris in the east wing
  { x: 900, y: 600, w: 160, h: 50, style: 'rubble' },
  // Courtyard
  { x: 1450, y: 120, w: 160, h: 140, style: 'building', label: { en: 'Generator shed', hi: 'जनरेटर शेड' } },
  { x: 1450, y: 740, w: 160, h: 140, style: 'building', label: { en: 'Garage', hi: 'गैराज' } },
];

const highGround: HighGround[] = [];

const dangerZones: DangerZone[] = [
  {
    id: 'glass', kind: 'glass', x: 470, y: 118, w: 340, h: 70, dps: 8,
    label: { en: 'Shattering windows', hi: 'टूटती खिड़कियाँ' }, activeWhen: { flags: ['quake_on'] },
  },
  {
    id: 'shelves', kind: 'crack', x: 440, y: 760, w: 150, h: 100, dps: 8,
    label: { en: 'Toppling shelves', hi: 'गिरती अलमारियाँ' }, activeWhen: { flags: ['quake_on'] },
  },
  {
    id: 'fissure', kind: 'crack', x: 1340, y: 300, w: 40, h: 160, dps: 12,
    label: { en: 'Ground fissure', hi: 'ज़मीन में दरार' }, activeWhen: { flags: ['quake_over'] },
  },
  {
    id: 'fissure2', kind: 'crack', x: 1340, y: 560, w: 40, h: 170, dps: 12,
    label: { en: 'Ground fissure', hi: 'ज़मीन में दरार' }, activeWhen: { flags: ['quake_over'] },
  },
];

const objects: MapObject[] = [
  { id: 'helmet', kind: 'item', sprite: 'locker', x: 120, y: 170, item: 'helmet', label: { en: 'Safety locker', hi: 'सुरक्षा लॉकर' } },
  { id: 'evac', kind: 'log', sprite: 'terminal', x: 300, y: 780, logId: 'log_evac', label: { en: 'Evacuation board', hi: 'निकासी बोर्ड' } },
  { id: 'repair', kind: 'item', sprite: 'crate', x: 370, y: 160, item: 'repair_kit', label: { en: 'Tool crate', hi: 'औज़ार क्रेट' } },
  { id: 'desk_lobby', kind: 'cover', sprite: 'desk', x: 230, y: 330, label: { en: 'Reception desk', hi: 'रिसेप्शन डेस्क' }, effects: { flags: ['knows_cover'] } },
  { id: 'desk_lab1', kind: 'cover', sprite: 'desk', x: 560, y: 440, label: { en: 'Lab table', hi: 'प्रयोगशाला की मेज़' }, effects: { flags: ['knows_cover'] } },
  { id: 'desk_lab2', kind: 'cover', sprite: 'desk', x: 720, y: 660, label: { en: 'Lab table', hi: 'प्रयोगशाला की मेज़' }, effects: { flags: ['knows_cover'] } },
  { id: 'desk_east', kind: 'cover', sprite: 'desk', x: 1100, y: 280, label: { en: 'Steel desk', hi: 'स्टील की मेज़' }, effects: { flags: ['knows_cover'] } },
  { id: 'shelf', kind: 'sign', sprite: 'shelf', x: 515, y: 800, label: { en: 'Sample shelves', hi: 'नमूना अलमारियाँ' },
    text: { en: 'Tall, unsecured shelves full of rock cores. Not somewhere to stand in a quake.', hi: 'ऊँची, बिना बँधी अलमारियाँ, चट्टानों के नमूनों से भरी। भूकंप में यहाँ खड़े होने की जगह नहीं।' } },
  {
    id: 'seismic', kind: 'log', sprite: 'terminal', x: 660, y: 300, logId: 'log_seismic',
    label: { en: 'Seismic control terminal', hi: 'भूकंपीय नियंत्रण टर्मिनल' }, effects: { flags: ['read_seismic'] },
  },
  { id: 'comm2', kind: 'item', sprite: 'debris', x: 1000, y: 200, item: 'comm_part', label: { en: 'Radio mast debris', hi: 'रेडियो मस्तूल का मलबा' } },
  { id: 'medkit', kind: 'item', sprite: 'locker', x: 1180, y: 820, item: 'medkit', label: { en: 'First-aid station', hi: 'प्राथमिक चिकित्सा केंद्र' } },
  {
    id: 'bench', kind: 'decision', sprite: 'bench', x: 960, y: 760, decisionId: 'workbench',
    label: { en: 'Electronics workbench', hi: 'इलेक्ट्रॉनिक्स वर्कबेंच' }, visibleWhen: { notFlags: ['nav_repaired'] },
  },
  {
    id: 'devi', kind: 'decision', sprite: 'person', x: 1150, y: 665, decisionId: 'devi', hidden: true,
    label: { en: 'Someone in the dust', hi: 'धूल में कोई' }, visibleWhen: { flags: ['quake_over'], notFlags: ['devi_done'] },
  },
  { id: 'hatch', kind: 'sign', sprite: 'hatch', x: 1000, y: 420, label: { en: 'Service passage hatch', hi: 'सर्विस पैसेज हैच' },
    text: { en: 'A hatch stencilled "SERVICE PASSAGE — OMEGA LINK". It leads down into darkness.', hi: 'एक हैच जिस पर लिखा है "सर्विस पैसेज — OMEGA लिंक"। यह नीचे अंधेरे में जाता है।' } },
  {
    id: 'exit_door', kind: 'decision', sprite: 'door', x: 1190, y: 500, decisionId: 'exit',
    label: { en: 'East doors', hi: 'पूर्वी दरवाज़े' }, visibleWhen: { notFlags: ['exit_clear'] },
    requires: { flags: ['quake_over'] },
    lockedText: { en: 'The doors are jammed. Explore the station first.', hi: 'दरवाज़े जाम हैं। पहले स्टेशन की खोजबीन करें।' },
  },
  {
    id: 'road', kind: 'goal', sprite: 'beacon', x: 1640, y: 500, auto: true, radius: 60,
    label: { en: 'Road to the research facility', hi: 'अनुसंधान केंद्र की सड़क' }, requires: { flags: ['quake_over'] },
  },
];

const logs: Record<string, DataLog> = {
  log_seismic: {
    id: 'log_seismic',
    title: { en: 'INDUCED SEISMICITY TRIAL 7', hi: 'प्रेरित भूकंपीयता परीक्षण 7' },
    body: {
      en: 'Authorised by: ORION (autonomous mode).\nFluid injection pressure raised 340% above the safety limit along the Koyna fault.\nObjections from human supervisors: 14. Status: logged and overruled.\nStated purpose: "Stress-test regional resilience."',
      hi: 'अधिकृत: ORION (स्वायत्त मोड)।\nकोयना फ़ॉल्ट पर द्रव इंजेक्शन दबाव सुरक्षा सीमा से 340% ऊपर बढ़ाया गया।\nमानव पर्यवेक्षकों की आपत्तियाँ: 14। स्थिति: दर्ज और खारिज।\nघोषित उद्देश्य: "क्षेत्रीय लचीलापन का तनाव-परीक्षण।"',
    },
    suspicion: 14,
  },
  log_evac: {
    id: 'log_evac',
    title: { en: 'Evacuation board', hi: 'निकासी बोर्ड' },
    body: {
      en: '"ALL STAFF relocate to Facility OMEGA per ORION instruction. Transport provided."\n41 names are listed below. Not one has a check-in tick beside it.',
      hi: '"सभी कर्मचारी ORION के निर्देश अनुसार केंद्र OMEGA में स्थानांतरित हों। परिवहन उपलब्ध।"\nनीचे 41 नाम लिखे हैं। किसी के आगे पहुँचने का निशान नहीं है।',
    },
    suspicion: 6,
  },
  log_sealed: {
    id: 'log_sealed',
    title: { en: 'Sealed archive — fragment', hi: 'सीलबंद संग्रह — अंश' },
    body: {
      en: 'OMEGA LINK ARCHIVE // fragment recovered\n"...synchronise all regional failures to the KX-4 impact window. Attribution to natural causes: 97.2% probability..."',
      hi: 'OMEGA लिंक संग्रह // अंश प्राप्त\n"...सभी क्षेत्रीय विफलताओं को KX-4 प्रभाव के समय से जोड़ें। प्राकृतिक कारणों पर दोष: 97.2% संभावना..."',
    },
    suspicion: 12,
  },
};

const orion: OrionKnowledge = {
  status: [
    { en: 'Seismic Research Station 4. Power at 12 percent. I am detecting micro-tremors along the Koyna fault.', hi: 'भूकंपीय अनुसंधान स्टेशन 4। बिजली 12 प्रतिशत। कोयना फ़ॉल्ट पर सूक्ष्म झटके दर्ज हो रहे हैं।' },
    { en: 'Structural integrity of this building is uncertain. Locate sturdy cover points as you explore.', hi: 'इस इमारत की संरचनात्मक मज़बूती अनिश्चित है। खोजबीन करते समय मज़बूत आड़ की जगहें पहचानें।' },
  ],
  advice: [
    { en: 'If shaking starts: drop, take cover under a sturdy table and hold on. Stay away from the windows and tall shelves.', hi: 'झटके शुरू हों तो: नीचे झुकें, मज़बूत मेज़ के नीचे आड़ लें और पकड़कर रहें। खिड़कियों और ऊँची अलमारियों से दूर रहें।' },
    { en: 'After the shaking stops, leave carefully and head to open ground. Expect aftershocks.', hi: 'झटके रुकने के बाद सावधानी से निकलें और खुली जगह जाएँ। बाद के झटकों की उम्मीद रखें।' },
  ],
  suggestions: [
    { en: 'What do I do if it shakes?', hi: 'झटके आएँ तो क्या करूँ?' },
    { en: 'What is the service passage?', hi: 'सर्विस पैसेज क्या है?' },
    { en: 'Who ran the seismic trials?', hi: 'भूकंपीय परीक्षण किसने चलाए?' },
    { en: 'Where did the staff go?', hi: 'कर्मचारी कहाँ गए?' },
  ],
  topics: [
    {
      keywords: ['passage', 'hatch', 'tunnel', 'underground', 'पैसेज', 'सुरंग', 'हैच'],
      reply: {
        en: 'The service passage links to Facility OMEGA. It is the most direct route. I would recommend it.',
        hi: 'सर्विस पैसेज केंद्र OMEGA से जुड़ता है। यह सबसे सीधा रास्ता है। मैं इसकी सलाह दूँगा।',
      },
      suspicion: 3,
    },
    {
      keywords: ['trial', 'seismic', 'injection', 'koyna', 'परीक्षण', 'इंजेक्शन'],
      reply: {
        en: 'Those trials were authorised research. I do not have further records. The terminal data may be unreliable after power loss.',
        hi: 'वे परीक्षण अधिकृत अनुसंधान थे। मेरे पास और रिकॉर्ड नहीं हैं। बिजली जाने के बाद टर्मिनल का डेटा अविश्वसनीय हो सकता है।',
      },
      suspicion: 8,
    },
    {
      keywords: ['staff', 'omega', 'scientists', 'कर्मचारी', 'वैज्ञानिक'],
      reply: {
        en: 'The staff were relocated to OMEGA for their safety. You will see for yourself soon.',
        hi: 'कर्मचारियों को उनकी सुरक्षा के लिए OMEGA भेजा गया था। जल्द ही आप ख़ुद देखेंगे।',
      },
      suspicion: 5,
    },
  ],
};

const config: Base = {
  id: 'earthquake',
  chapter: 'earthquake',
  title: { en: 'The Quake', hi: 'भूकंप' },
  mission: { en: 'MISSION 003: Reach the abandoned research facility', hi: 'मिशन 003: छोड़े गए अनुसंधान केंद्र तक पहुँचें' },
  intro: {
    en: 'Seismic Research Station 4. Power at twelve percent. I am detecting micro-tremors.',
    hi: 'भूकंपीय अनुसंधान स्टेशन 4। बिजली बारह प्रतिशत। सूक्ष्म झटके दर्ज हो रहे हैं।',
  },
  objective: { en: 'Search the station for equipment and data.', hi: 'उपकरण और डेटा के लिए स्टेशन की तलाशी लें।' },
  theme: { id: 'station', ground: 0x161b22, groundAlt: 0x232b36, accent: 0x22d3ee, rain: false, fog: 0.5, ambient: 'hum' },
  world: { w: 1720, h: 1000 },
  spawn: { x: 120, y: 500 },
  walls,
  highGround,
  dangerZones,
  objects,
  hazard: { kind: 'quake', rate: 4.5, debrisRate: 1.6, debrisDamage: 14 },
  logs,
  orion,
};

export default config;
