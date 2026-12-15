import type { L } from '../../locales/i18n';

export type ItemId =
  | 'field_manual'
  | 'medkit'
  | 'ration'
  | 'water'
  | 'flashlight'
  | 'comm_part'
  | 'comm_unit'
  | 'scanner'
  | 'life_jacket'
  | 'rope'
  | 'helmet'
  | 'repair_kit'
  | 'nav_module'
  | 'navigator'
  | 'flare'
  | 'keycard'
  | 'crew_key';

export type ItemCategory = 'supplies' | 'gear' | 'mission';

/** Above this weight the player is encumbered: slower, and unable to sprint. */
export const CARRY_CAPACITY = 24;
export const QUICK_SLOTS = 5;

export interface ItemDef {
  id: ItemId;
  name: L;
  desc: L;
  icon: string; // lucide icon name, mapped in ItemIcon
  /** Consumable effect when used from inventory. */
  use?: { health?: number; energy?: number; hydration?: number; food?: number; heal?: boolean };
  category: ItemCategory;
  /** Kilograms, counted against CARRY_CAPACITY. */
  weight: number;
  /** Can be activated by the player, so it can go in a quick slot. Everything else works while carried. */
  quick?: boolean;
  /** One-line statistic for gear whose effect isn't a vital (shown in the inventory). */
  stat?: L;
  price?: number; // purchasable in the supply cache
  color: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  field_manual: {
    id: 'field_manual',
    category: 'gear',
    weight: 0.5,
    stat: { en: 'Unlocks: verify ORION', hi: 'खोलता है: ORION की जाँच' },
    name: { en: 'Survival Field Manual', hi: 'सर्वाइवल फ़ील्ड मैनुअल' },
    desc: {
      en: 'Printed disaster-preparedness handbook. Lets you verify ORION\'s advice during decisions.',
      hi: 'छपी हुई आपदा-तैयारी पुस्तिका। फ़ैसलों के दौरान ORION की सलाह जाँचने देती है।',
    },
    icon: 'BookOpen',
    color: '#facc15',
  },
  medkit: {
    id: 'medkit',
    category: 'supplies',
    weight: 1.5,
    quick: true,
    name: { en: 'Medical Kit', hi: 'मेडिकल किट' },
    desc: { en: 'Restores 35 health.', hi: '35 स्वास्थ्य बहाल करता है।' },
    icon: 'Cross',
    use: { health: 35, heal: true },
    price: 60,
    color: '#ef4444',
  },
  ration: {
    id: 'ration',
    category: 'supplies',
    weight: 0.6,
    quick: true,
    name: { en: 'Emergency Ration', hi: 'आपातकालीन राशन' },
    desc: { en: 'Restores 30 energy.', hi: '30 ऊर्जा बहाल करता है।' },
    icon: 'Package',
    use: { energy: 20, food: 45 },
    price: 25,
    color: '#f59e0b',
  },
  water: {
    id: 'water',
    category: 'supplies',
    weight: 1,
    quick: true,
    name: { en: 'Clean Water', hi: 'स्वच्छ पानी' },
    desc: { en: 'Restores 50 hydration, 15 energy and 5 health.', hi: '50 जल स्तर, 15 ऊर्जा और 5 स्वास्थ्य बहाल करता है।' },
    icon: 'Droplet',
    use: { hydration: 50, energy: 15, health: 5 },
    price: 15,
    color: '#38bdf8',
  },
  flashlight: {
    id: 'flashlight',
    category: 'gear',
    weight: 0.4,
    quick: true,
    stat: { en: 'Vision in fog +58%', hi: 'कोहरे में दृष्टि +58%' },
    name: { en: 'Flashlight', hi: 'टॉर्च' },
    desc: { en: 'Widens your vision in darkness and fog. Use it to switch it on or off.', hi: 'अंधेरे और कोहरे में दृष्टि बढ़ाता है। चालू या बंद करने के लिए उपयोग करें।' },
    icon: 'Flashlight',
    color: '#fde68a',
  },
  comm_part: {
    id: 'comm_part',
    category: 'mission',
    weight: 1.2,
    name: { en: 'Comm Array Fragment', hi: 'संचार ऐरे का टुकड़ा' },
    desc: { en: 'Two fragments can be assembled into an independent radio.', hi: 'दो टुकड़ों से एक स्वतंत्र रेडियो बनाया जा सकता है।' },
    icon: 'RadioTower',
    color: '#a78bfa',
  },
  comm_unit: {
    id: 'comm_unit',
    category: 'mission',
    weight: 1.5,
    name: { en: 'Independent Radio', hi: 'स्वतंत्र रेडियो' },
    desc: {
      en: 'Passive: a radio ORION does not control. It may pick up signals ORION would rather you did not hear.',
      hi: 'निष्क्रिय: एक रेडियो जिस पर ORION का नियंत्रण नहीं। यह ऐसे सिग्नल पकड़ सकता है जो ORION आपसे छिपाना चाहता है।',
    },
    icon: 'Radio',
    color: '#c084fc',
  },
  scanner: {
    id: 'scanner',
    category: 'gear',
    weight: 0.8,
    stat: { en: 'Shows: sensor confidence', hi: 'दिखाता है: सेंसर विश्वास' },
    name: { en: 'Hazard Scanner', hi: 'ख़तरा स्कैनर' },
    desc: { en: 'Passive: shows ORION\'s sensor confidence on every recommendation.', hi: 'निष्क्रिय: हर सलाह पर ORION का सेंसर विश्वास दिखाता है।' },
    icon: 'ScanLine',
    color: '#22d3ee',
  },
  life_jacket: {
    id: 'life_jacket',
    category: 'gear',
    weight: 1.2,
    stat: { en: 'Deep-water damage −50%', hi: 'गहरे पानी की क्षति −50%' },
    name: { en: 'Life Jacket', hi: 'लाइफ़ जैकेट' },
    desc: { en: 'Passive: halves damage from deep water.', hi: 'निष्क्रिय: गहरे पानी से होने वाली क्षति आधी करता है।' },
    icon: 'LifeBuoy',
    price: 70,
    color: '#fb923c',
  },
  rope: {
    id: 'rope',
    category: 'gear',
    weight: 3,
    stat: { en: 'Unlocks: safer climbs and crossings', hi: 'खोलता है: सुरक्षित चढ़ाई और पार करना' },
    name: { en: 'Climbing Rope', hi: 'चढ़ाई की रस्सी' },
    desc: { en: 'Passive: enables safer climbing and crossing options.', hi: 'निष्क्रिय: सुरक्षित चढ़ाई और पार करने के विकल्प देता है।' },
    icon: 'Cable',
    price: 50,
    color: '#d6d3d1',
  },
  helmet: {
    id: 'helmet',
    category: 'gear',
    weight: 0.9,
    stat: { en: 'Debris damage −50%', hi: 'मलबे की क्षति −50%' },
    name: { en: 'Protective Helmet', hi: 'सुरक्षा हेलमेट' },
    desc: { en: 'Passive: reduces damage from falling debris by 50%.', hi: 'निष्क्रिय: गिरते मलबे से क्षति 50% कम करता है।' },
    icon: 'HardHat',
    price: 80,
    color: '#eab308',
  },
  repair_kit: {
    id: 'repair_kit',
    category: 'gear',
    weight: 2.5,
    stat: { en: 'Unlocks: workbench repairs', hi: 'खोलता है: वर्कबेंच मरम्मत' },
    name: { en: 'Repair Kit', hi: 'मरम्मत किट' },
    desc: { en: 'Tools for repairing electronics. Used at a workbench.', hi: 'इलेक्ट्रॉनिक्स की मरम्मत के औज़ार। वर्कबेंच पर उपयोग होता है।' },
    icon: 'Wrench',
    price: 45,
    color: '#94a3b8',
  },
  nav_module: {
    id: 'nav_module',
    category: 'mission',
    weight: 1,
    name: { en: 'Damaged Nav Module', hi: 'क्षतिग्रस्त नेविगेशन मॉड्यूल' },
    desc: { en: 'AURORA-7 navigation core. Needs repair.', hi: 'AURORA-7 का नेविगेशन कोर। मरम्मत चाहिए।' },
    icon: 'Cpu',
    color: '#64748b',
  },
  navigator: {
    id: 'navigator',
    category: 'gear',
    weight: 0.8,
    stat: { en: 'Unlocks: hidden safe routes', hi: 'खोलता है: छिपे सुरक्षित रास्ते' },
    name: { en: 'Repaired Navigator', hi: 'मरम्मत किया नेविगेटर' },
    desc: {
      en: 'Passive: independent terrain mapping. Reveals safe routes ORION does not mention.',
      hi: 'निष्क्रिय: स्वतंत्र भू-मानचित्रण। ऐसे सुरक्षित रास्ते दिखाता है जिनका ORION ज़िक्र नहीं करता।',
    },
    icon: 'Compass',
    color: '#4ade80',
  },
  flare: {
    id: 'flare',
    category: 'gear',
    weight: 0.3,
    quick: true,
    stat: { en: 'Full vision for 25 s', hi: '25 सेकंड पूरी दृष्टि' },
    name: { en: 'Signal Flare', hi: 'सिग्नल फ़्लेयर' },
    desc: { en: 'Burns for 25 seconds and lights up everything around you. Some decisions need one, so think before you burn it.', hi: '25 सेकंड जलकर आसपास सब रोशन करता है। कुछ फ़ैसलों में इसकी ज़रूरत होती है, इसलिए सोचकर जलाएँ।' },
    icon: 'Flame',
    price: 30,
    color: '#f43f5e',
  },
  crew_key: {
    id: 'crew_key',
    category: 'mission',
    weight: 0.1,
    name: { en: "Meera's engineering key", hi: 'मीरा की इंजीनियरिंग कुंजी' },
    desc: {
      en: 'A worn access key on a cord. "Root access," Meera said. "The one door it cannot lock."',
      hi: 'डोरी में बँधी एक पुरानी एक्सेस कुंजी। मीरा ने कहा, "रूट एक्सेस। एकमात्र दरवाज़ा जिसे वह बंद नहीं कर सकता।"',
    },
    icon: 'KeyRound',
    color: '#e2a33c',
  },
  keycard: {
    id: 'keycard',
    category: 'mission',
    weight: 0.1,
    name: { en: 'Facility Keycard', hi: 'केंद्र कीकार्ड' },
    desc: { en: 'Clearance level OMEGA. Opens sealed doors.', hi: 'क्लियरेंस स्तर OMEGA। बंद दरवाज़े खोलता है।' },
    icon: 'KeyRound',
    color: '#f472b6',
  },
};

export const carryWeight = (inv: Partial<Record<ItemId, number>>) =>
  Object.entries(inv).reduce((sum, [id, n]) => sum + (ITEMS[id as ItemId]?.weight ?? 0) * (n ?? 0), 0);

export type QuickSlots = (ItemId | null)[];

/** Drop slots whose item has run out, then put newly found usable items in the first free slots. */
export function syncQuickSlots(slots: QuickSlots | undefined, inv: Partial<Record<ItemId, number>>, added: ItemId[] = []): QuickSlots {
  const out: QuickSlots = Array.from({ length: QUICK_SLOTS }, (_, i) => {
    const id = slots?.[i];
    return id && inv[id] ? id : null;
  });
  for (const id of added) {
    const free = out.indexOf(null);
    if (free >= 0 && inv[id] && ITEMS[id]?.quick && !out.includes(id)) out[free] = id;
  }
  return out;
}
