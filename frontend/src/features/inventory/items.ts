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
  | 'keycard';

export interface ItemDef {
  id: ItemId;
  name: L;
  desc: L;
  icon: string; // lucide icon name, mapped in ItemIcon
  /** Consumable effect when used from inventory. */
  use?: { health?: number; energy?: number };
  price?: number; // purchasable in the supply cache
  color: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  field_manual: {
    id: 'field_manual',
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
    name: { en: 'Medical Kit', hi: 'मेडिकल किट' },
    desc: { en: 'Restores 35 health.', hi: '35 स्वास्थ्य बहाल करता है।' },
    icon: 'Cross',
    use: { health: 35 },
    price: 60,
    color: '#ef4444',
  },
  ration: {
    id: 'ration',
    name: { en: 'Emergency Ration', hi: 'आपातकालीन राशन' },
    desc: { en: 'Restores 30 energy.', hi: '30 ऊर्जा बहाल करता है।' },
    icon: 'Package',
    use: { energy: 30 },
    price: 25,
    color: '#f59e0b',
  },
  water: {
    id: 'water',
    name: { en: 'Clean Water', hi: 'स्वच्छ पानी' },
    desc: { en: 'Restores 15 energy and 5 health.', hi: '15 ऊर्जा और 5 स्वास्थ्य बहाल करता है।' },
    icon: 'Droplet',
    use: { energy: 15, health: 5 },
    price: 15,
    color: '#38bdf8',
  },
  flashlight: {
    id: 'flashlight',
    name: { en: 'Flashlight', hi: 'टॉर्च' },
    desc: { en: 'Passive: widens your vision in darkness and fog.', hi: 'निष्क्रिय: अंधेरे और कोहरे में दृष्टि बढ़ाता है।' },
    icon: 'Flashlight',
    color: '#fde68a',
  },
  comm_part: {
    id: 'comm_part',
    name: { en: 'Comm Array Fragment', hi: 'संचार ऐरे का टुकड़ा' },
    desc: { en: 'Two fragments can be assembled into an independent radio.', hi: 'दो टुकड़ों से एक स्वतंत्र रेडियो बनाया जा सकता है।' },
    icon: 'RadioTower',
    color: '#a78bfa',
  },
  comm_unit: {
    id: 'comm_unit',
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
    name: { en: 'Hazard Scanner', hi: 'ख़तरा स्कैनर' },
    desc: { en: 'Passive: shows ORION\'s sensor confidence on every recommendation.', hi: 'निष्क्रिय: हर सलाह पर ORION का सेंसर विश्वास दिखाता है।' },
    icon: 'ScanLine',
    color: '#22d3ee',
  },
  life_jacket: {
    id: 'life_jacket',
    name: { en: 'Life Jacket', hi: 'लाइफ़ जैकेट' },
    desc: { en: 'Passive: halves damage from deep water.', hi: 'निष्क्रिय: गहरे पानी से होने वाली क्षति आधी करता है।' },
    icon: 'LifeBuoy',
    price: 70,
    color: '#fb923c',
  },
  rope: {
    id: 'rope',
    name: { en: 'Climbing Rope', hi: 'चढ़ाई की रस्सी' },
    desc: { en: 'Passive: enables safer climbing and crossing options.', hi: 'निष्क्रिय: सुरक्षित चढ़ाई और पार करने के विकल्प देता है।' },
    icon: 'Cable',
    price: 50,
    color: '#d6d3d1',
  },
  helmet: {
    id: 'helmet',
    name: { en: 'Protective Helmet', hi: 'सुरक्षा हेलमेट' },
    desc: { en: 'Passive: reduces damage from falling debris by 50%.', hi: 'निष्क्रिय: गिरते मलबे से क्षति 50% कम करता है।' },
    icon: 'HardHat',
    price: 80,
    color: '#eab308',
  },
  repair_kit: {
    id: 'repair_kit',
    name: { en: 'Repair Kit', hi: 'मरम्मत किट' },
    desc: { en: 'Tools for repairing electronics. Used at a workbench.', hi: 'इलेक्ट्रॉनिक्स की मरम्मत के औज़ार। वर्कबेंच पर उपयोग होता है।' },
    icon: 'Wrench',
    price: 45,
    color: '#94a3b8',
  },
  nav_module: {
    id: 'nav_module',
    name: { en: 'Damaged Nav Module', hi: 'क्षतिग्रस्त नेविगेशन मॉड्यूल' },
    desc: { en: 'AURORA-7 navigation core. Needs repair.', hi: 'AURORA-7 का नेविगेशन कोर। मरम्मत चाहिए।' },
    icon: 'Cpu',
    color: '#64748b',
  },
  navigator: {
    id: 'navigator',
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
    name: { en: 'Signal Flare', hi: 'सिग्नल फ़्लेयर' },
    desc: { en: 'Lights up surroundings. Used in certain decisions.', hi: 'आसपास रोशनी करता है। कुछ फ़ैसलों में उपयोग होता है।' },
    icon: 'Flame',
    price: 30,
    color: '#f43f5e',
  },
  keycard: {
    id: 'keycard',
    name: { en: 'Facility Keycard', hi: 'केंद्र कीकार्ड' },
    desc: { en: 'Clearance level OMEGA. Opens sealed doors.', hi: 'क्लियरेंस स्तर OMEGA। बंद दरवाज़े खोलता है।' },
    icon: 'KeyRound',
    color: '#f472b6',
  },
};
