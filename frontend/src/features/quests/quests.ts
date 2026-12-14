import type { L } from '../../locales/i18n';
import type { ProgressState } from '../../store/gameStore';
import type { ItemId } from '../inventory/items';

export interface QuestDef {
  id: string;
  code: string;
  title: L;
  objective: L;
  description: L;
  goal: number;
  /** Returns current progress (0..goal) computed from saved state. */
  progress: (s: ProgressState) => number;
  reward: { xp: number; credits: number; item?: string };
}

const has = (s: ProgressState, item: ItemId) => (s.inventory[item] ?? 0) > 0;
const flag = (s: ProgressState, f: string) => s.flags.includes(f);

export const QUESTS: QuestDef[] = [
  {
    id: 'q_medkit',
    code: 'QUEST 001',
    title: { en: 'Find an emergency medical kit', hi: 'आपातकालीन मेडिकल किट खोजें' },
    objective: { en: 'Search the wreckage for medical supplies.', hi: 'मलबे में चिकित्सा आपूर्ति खोजें।' },
    description: {
      en: 'AURORA-7 carried trauma kits in the emergency lockers. You will need one.',
      hi: 'AURORA-7 में आपातकालीन लॉकरों में ट्रॉमा किट थे। आपको एक की ज़रूरत होगी।',
    },
    goal: 1,
    progress: (s) => (flag(s, 'found_medkit') ? 1 : 0),
    reward: { xp: 60, credits: 30 },
  },
  {
    id: 'q_comms',
    code: 'QUEST 002',
    title: { en: 'Recover communication equipment', hi: 'संचार उपकरण बरामद करें' },
    objective: { en: 'Find 2 comm array fragments.', hi: 'संचार ऐरे के 2 टुकड़े खोजें।' },
    description: {
      en: 'The comm array shattered on impact. With two fragments you could build a radio that does not route through ORION.',
      hi: 'टक्कर से संचार ऐरे टूट गया। दो टुकड़ों से आप ऐसा रेडियो बना सकते हैं जो ORION से होकर नहीं जाता।',
    },
    goal: 2,
    progress: (s) => Math.min(2, (s.counters.comm_parts ?? 0)),
    reward: { xp: 120, credits: 60, item: 'comm_unit' },
  },
  {
    id: 'q_supplies',
    code: 'QUEST 003',
    title: { en: 'Find food and clean water', hi: 'भोजन और स्वच्छ पानी खोजें' },
    objective: { en: 'Collect 1 ration and 1 clean water.', hi: '1 राशन और 1 स्वच्छ पानी इकट्ठा करें।' },
    description: {
      en: 'Flood water is contaminated. Sealed supplies are the only safe option.',
      hi: 'बाढ़ का पानी दूषित है। सीलबंद आपूर्ति ही सुरक्षित विकल्प है।',
    },
    goal: 2,
    progress: (s) => (flag(s, 'found_ration') ? 1 : 0) + (flag(s, 'found_water') ? 1 : 0),
    reward: { xp: 80, credits: 40 },
  },
  {
    id: 'q_nav',
    code: 'QUEST 004',
    title: { en: 'Repair the navigation system', hi: 'नेविगेशन सिस्टम की मरम्मत करें' },
    objective: { en: 'Recover the nav module and a repair kit, then use a workbench.', hi: 'नेविगेशन मॉड्यूल और मरम्मत किट लेकर वर्कबेंच का उपयोग करें।' },
    description: {
      en: 'An independent navigator would let you check ORION\'s routes against your own map.',
      hi: 'एक स्वतंत्र नेविगेटर से आप ORION के रास्तों को अपने नक्शे से जाँच सकेंगे।',
    },
    goal: 3,
    progress: (s) =>
      flag(s, 'nav_repaired') ? 3 : (has(s, 'nav_module') ? 1 : 0) + (has(s, 'repair_kit') ? 1 : 0),
    reward: { xp: 150, credits: 70 },
  },
  {
    id: 'q_shelter',
    code: 'QUEST 005',
    title: { en: 'Discover an abandoned survivor shelter', hi: 'छोड़ा हुआ उत्तरजीवी आश्रय खोजें' },
    objective: { en: 'Find the hidden shelter in the mountains.', hi: 'पहाड़ों में छिपा आश्रय खोजें।' },
    description: {
      en: 'Radio chatter mentioned survivors gathering somewhere near Outpost 9. Maybe someone left answers.',
      hi: 'रेडियो पर आउटपोस्ट 9 के पास उत्तरजीवियों के इकट्ठा होने की बात थी। शायद कोई जवाब छोड़ गया हो।',
    },
    goal: 1,
    progress: (s) => (flag(s, 'found_shelter') ? 1 : 0),
    reward: { xp: 150, credits: 80, item: 'medkit' },
  },
];

export const QUEST_MAP = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
