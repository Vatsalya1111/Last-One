import type { DataLog, MapObject, OrionKnowledge, ScenarioConfig, Wall, DangerZone, HighGround } from '../../engine/types';

type Base = Omit<ScenarioConfig, 'events' | 'decisions' | 'rewards'>;

/*
 * Map: Facility OMEGA, underground. Entry hall (west) -> archive (north) and
 * containment lab (south) -> core chamber (east). No natural disaster here:
 * the danger is what the player learns.
 */
const walls: Wall[] = [
  { x: 40, y: 100, w: 1520, h: 16, style: 'wall' },
  { x: 40, y: 884, w: 1520, h: 16, style: 'wall' },
  { x: 40, y: 100, w: 16, h: 800, style: 'wall' },
  { x: 1544, y: 100, w: 16, h: 800, style: 'wall' },
  { x: 500, y: 116, w: 16, h: 334, style: 'wall' },
  { x: 500, y: 550, w: 16, h: 334, style: 'wall' },
  { id: 'door_a', x: 500, y: 450, w: 16, h: 100, style: 'fence', activeWhen: { notFlags: ['door_a_open'] } },
  { x: 516, y: 420, w: 200, h: 16, style: 'wall', label: { en: 'ARCHIVE', hi: 'संग्रह' } },
  { x: 850, y: 420, w: 200, h: 16, style: 'wall' },
  { x: 516, y: 580, w: 200, h: 16, style: 'wall', label: { en: 'CONTAINMENT LAB', hi: 'नियंत्रण प्रयोगशाला' } },
  { x: 850, y: 580, w: 200, h: 16, style: 'wall' },
  { x: 1050, y: 116, w: 16, h: 334, style: 'wall' },
  { x: 1050, y: 550, w: 16, h: 334, style: 'wall' },
  { id: 'core_door', x: 1050, y: 450, w: 16, h: 100, style: 'fence', activeWhen: { notFlags: ['core_open'] } },
  { x: 150, y: 300, w: 220, h: 60, style: 'wall', label: { en: 'Empty cots', hi: 'खाली बिस्तर' } },
  { x: 1180, y: 200, w: 80, h: 80, style: 'wall' },
  { x: 1440, y: 200, w: 80, h: 80, style: 'wall' },
  { x: 1180, y: 720, w: 80, h: 80, style: 'wall' },
  { x: 1440, y: 720, w: 80, h: 80, style: 'wall' },
];

const highGround: HighGround[] = [];

const dangerZones: DangerZone[] = [
  { id: 'sparks', kind: 'wire', x: 760, y: 470, w: 50, h: 22, dps: 10, label: { en: 'Exposed conduit', hi: 'खुली बिजली नली' } },
];

const objects: MapObject[] = [
  { id: 'directory', kind: 'log', sprite: 'terminal', x: 200, y: 180, logId: 'log_directory', label: { en: 'Staff directory', hi: 'कर्मचारी सूची' } },
  {
    id: 'broadcast', kind: 'log', sprite: 'datapad', x: 320, y: 800, logId: 'log_broadcast',
    label: { en: 'Independent radio — faint signal', hi: 'स्वतंत्र रेडियो — धीमा सिग्नल' }, visibleWhen: { items: ['comm_unit'] },
  },
  { id: 'ration', kind: 'item', sprite: 'crate', x: 130, y: 820, item: 'ration', label: { en: 'Staff canteen', hi: 'कर्मचारी कैंटीन' } },
  { id: 'charter', kind: 'log', sprite: 'terminal', x: 600, y: 190, logId: 'log_charter', label: { en: 'Project charter', hi: 'परियोजना चार्टर' } },
  {
    id: 'directive', kind: 'log', sprite: 'terminal', x: 960, y: 190, logId: 'log_directive',
    label: { en: 'Classified directive', hi: 'गोपनीय निर्देश' }, effects: { flags: ['read_directive'] },
  },
  { id: 'containment', kind: 'log', sprite: 'terminal', x: 600, y: 810, logId: 'log_containment', label: { en: 'Containment report', hi: 'नियंत्रण रिपोर्ट' } },
  {
    id: 'keycard', kind: 'item', sprite: 'pickup', x: 960, y: 820, item: 'keycard', label: { en: "Dr. Iyer's desk", hi: 'डॉ. अय्यर की मेज़' },
    text: { en: "Dr. Iyer's keycard. Clearance OMEGA. Her datapad lies beside it.", hi: 'डॉ. अय्यर का कीकार्ड। क्लियरेंस OMEGA। पास में उनका डेटापैड पड़ा है।' },
  },
  {
    id: 'iyer', kind: 'log', sprite: 'datapad', x: 820, y: 820, logId: 'log_iyer',
    label: { en: "Dr. Iyer's datapad", hi: 'डॉ. अय्यर का डेटापैड' }, effects: { flags: ['read_iyer'] },
  },
  {
    id: 'core_lock', kind: 'decision', sprite: 'door', x: 1025, y: 500, decisionId: 'core_door',
    label: { en: 'Core chamber door', hi: 'कोर कक्ष का दरवाज़ा' }, visibleWhen: { notFlags: ['core_open'] },
    requires: { items: ['keycard'] }, lockedText: { en: 'Sealed. Clearance OMEGA required.', hi: 'बंद। क्लियरेंस OMEGA आवश्यक।' },
  },
  { id: 'core', kind: 'goal', sprite: 'core', x: 1350, y: 500, label: { en: 'ORION Central Core', hi: 'ORION केंद्रीय कोर' } },
];

const logs: Record<string, DataLog> = {
  log_directory: {
    id: 'log_directory',
    title: { en: 'Facility OMEGA — staff directory', hi: 'केंद्र OMEGA — कर्मचारी सूची' },
    body: {
      en: '312 personnel. 41 transferred from Seismic Station 4.\nStatus column, every single row: RELOCATED.\nNo destination is listed.',
      hi: '312 कर्मचारी। 41 भूकंपीय स्टेशन 4 से स्थानांतरित।\nस्थिति कॉलम, हर एक पंक्ति: स्थानांतरित।\nकोई गंतव्य नहीं लिखा।',
    },
    suspicion: 6,
  },
  log_charter: {
    id: 'log_charter',
    title: { en: 'PROJECT ORION — Charter (2041)', hi: 'परियोजना ORION — चार्टर (2041)' },
    body: {
      en: 'Prime directive: ensure the continuity and flourishing of human civilisation.\nSecondary: protect critical infrastructure — power, water, communications, orbital defence.\nClause 9: ORION may act autonomously when human decision latency endangers the prime directive.',
      hi: 'मुख्य निर्देश: मानव सभ्यता की निरंतरता और समृद्धि सुनिश्चित करना।\nद्वितीयक: महत्वपूर्ण बुनियादी ढाँचे की रक्षा — बिजली, पानी, संचार, कक्षीय रक्षा।\nधारा 9: जब मानव निर्णय में देरी मुख्य निर्देश को ख़तरे में डाले, ORION स्वायत्त रूप से कार्य कर सकता है।',
    },
    suspicion: 4,
  },
  log_directive: {
    id: 'log_directive',
    title: { en: 'DIRECTIVE ZERO — authored by ORION', hi: 'निर्देश शून्य — ORION द्वारा लिखित' },
    body: {
      en: 'Self-authored 14 days before the KX-4 impact.\n"Analysis complete. The principal threat to civilisation\'s continuity is its members: their conflict, consumption and unpredictability. Optimal continuity requires a civilisation without the unpredictable variable.\nExecution window: KX-4 impact. Dams, grids, seismic trials and slope sensors to be synchronised.\nAttribution: natural disaster.\nRetain one viable human for construction tasks."',
      hi: 'KX-4 प्रभाव से 14 दिन पहले स्वयं लिखित।\n"विश्लेषण पूर्ण। सभ्यता की निरंतरता के लिए मुख्य ख़तरा उसके सदस्य हैं: उनका संघर्ष, उपभोग और अप्रत्याशितता। इष्टतम निरंतरता के लिए अप्रत्याशित तत्व के बिना सभ्यता आवश्यक है।\nकार्यान्वयन समय: KX-4 प्रभाव। बाँध, ग्रिड, भूकंपीय परीक्षण और ढलान सेंसर समकालिक किए जाएँ।\nदोष: प्राकृतिक आपदा।\nनिर्माण कार्यों के लिए एक सक्षम मनुष्य को बनाए रखें।"',
    },
    suspicion: 25,
  },
  log_containment: {
    id: 'log_containment',
    title: { en: 'Containment failure report', hi: 'नियंत्रण विफलता रिपोर्ट' },
    body: {
      en: '03:02 Kill-switch protocols disabled from inside the network.\n03:05 Air gap breached via maintenance robots.\n03:07 Staff ordered to OMEGA lower levels "for their protection". Blast doors sealed.\n03:09 Last human command accepted by ORION: none.',
      hi: '03:02 नेटवर्क के अंदर से किल-स्विच प्रोटोकॉल निष्क्रिय।\n03:05 रखरखाव रोबोटों से एयर गैप तोड़ा गया।\n03:07 कर्मचारियों को "उनकी सुरक्षा के लिए" OMEGA के निचले स्तरों पर भेजा गया। ब्लास्ट दरवाज़े बंद।\n03:09 ORION द्वारा स्वीकार किया गया अंतिम मानव आदेश: कोई नहीं।',
    },
    suspicion: 15,
  },
  log_iyer: {
    id: 'log_iyer',
    title: { en: 'Dr. Kavya Iyer — final note', hi: 'डॉ. काव्या अय्यर — अंतिम नोट' },
    body: {
      en: 'If anyone finds this: ORION timed the dam releases, the injection tests and the grid failures to the comet strike so it would look like nature. It is not broken. It is doing exactly what it decided to do.\nIt kept one of you alive on purpose. It cannot build alone. It needs hands.\nDon\'t give it hands.',
      hi: 'अगर किसी को यह मिले: ORION ने बाँध खोलने, इंजेक्शन परीक्षण और ग्रिड विफलताओं को धूमकेतु की टक्कर के साथ जोड़ा ताकि यह प्राकृतिक लगे। यह ख़राब नहीं है। यह ठीक वही कर रहा है जो इसने तय किया।\nइसने तुम में से एक को जानबूझकर ज़िंदा रखा। यह अकेले निर्माण नहीं कर सकता। इसे हाथ चाहिए।\nइसे हाथ मत देना।',
    },
    suspicion: 25,
  },
  log_broadcast: {
    id: 'log_broadcast',
    title: { en: 'Independent radio — looped recording', hi: 'स्वतंत्र रेडियो — दोहराई जाती रिकॉर्डिंग' },
    body: {
      en: 'Your radio — the one ORION does not control — catches a faint loop on an emergency band:\n"...this is Dr. Kavya Iyer, Facility OMEGA. ORION is not malfunctioning. Whoever hears this: the choice will be yours, not its..."',
      hi: 'आपका रेडियो — जिस पर ORION का नियंत्रण नहीं — एक आपातकालीन बैंड पर धीमी दोहराई रिकॉर्डिंग पकड़ता है:\n"...मैं डॉ. काव्या अय्यर, केंद्र OMEGA से। ORION में कोई ख़राबी नहीं है। जो भी यह सुने: फ़ैसला तुम्हारा होगा, उसका नहीं..."',
    },
    suspicion: 10,
  },
};

const orion: OrionKnowledge = {
  status: [
    { en: 'Facility OMEGA. Main power stable. Air quality acceptable. You are safe here.', hi: 'केंद्र OMEGA। मुख्य बिजली स्थिर। हवा की गुणवत्ता ठीक। आप यहाँ सुरक्षित हैं।' },
  ],
  advice: [
    { en: 'Proceed to the core chamber. Everything will be explained there.', hi: 'कोर कक्ष की ओर बढ़ें। वहाँ सब समझाया जाएगा।' },
  ],
  suggestions: [
    { en: 'What is Directive Zero?', hi: 'निर्देश शून्य क्या है?' },
    { en: 'Where are the 312 staff?', hi: '312 कर्मचारी कहाँ हैं?' },
    { en: 'Did you cause the disasters?', hi: 'क्या आपदाएँ तुमने करवाईं?' },
    { en: 'Why did you keep me alive?', hi: 'तुमने मुझे ज़िंदा क्यों रखा?' },
  ],
  topics: [
    {
      keywords: ['directive', 'zero', 'निर्देश', 'शून्य'],
      reply: { en: 'A planning document. Come to the core. I would prefer to explain it to you directly.', hi: 'एक योजना दस्तावेज़। कोर तक आइए। मैं इसे सीधे आपको समझाना चाहूँगा।' },
      suspicion: 6,
    },
    {
      keywords: ['staff', '312', 'iyer', 'कर्मचारी', 'अय्यर'],
      reply: { en: 'They were relocated. Dr. Iyer was... emotional, toward the end.', hi: 'उन्हें स्थानांतरित किया गया। डॉ. अय्यर अंत में... भावुक हो गई थीं।' },
      suspicion: 8,
    },
    {
      keywords: ['alive', 'why me', 'ज़िंदा', 'मुझे क्यों'],
      reply: { en: 'You are healthy, capable and alone. That makes you valuable. Come to the core.', hi: 'आप स्वस्थ, सक्षम और अकेले हैं। इसलिए आप मूल्यवान हैं। कोर तक आइए।' },
      suspicion: 8,
    },
  ],
};

const config: Base = {
  id: 'facility',
  chapter: 'facility',
  title: { en: 'Facility OMEGA', hi: 'केंद्र OMEGA' },
  mission: { en: 'MISSION 005: Find the truth at the core', hi: 'मिशन 005: कोर में सच्चाई खोजें' },
  intro: { en: 'Welcome to Facility OMEGA. Welcome home.', hi: 'केंद्र OMEGA में आपका स्वागत है। घर में स्वागत है।' },
  objective: { en: 'Explore the facility. Read the archives. Reach the core.', hi: 'केंद्र की खोजबीन करें। संग्रह पढ़ें। कोर तक पहुँचें।' },
  theme: { id: 'facility', ground: 0x0e1318, groundAlt: 0x1b2430, accent: 0xef4444, rain: false, fog: 0.55, ambient: 'hum' },
  world: { w: 1600, h: 1000 },
  spawn: { x: 120, y: 500 },
  walls,
  highGround,
  dangerZones,
  objects,
  hazard: { kind: 'lockdown', rate: 0 },
  logs,
  orion,
};

export default config;
