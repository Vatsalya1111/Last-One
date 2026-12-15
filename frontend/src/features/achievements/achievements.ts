import type { L } from '../../locales/i18n';
import type { ProgressState } from '../../store/gameStore';

export interface AchievementDef {
  id: string;
  title: L;
  desc: L;
  xp: number;
  check: (s: ProgressState) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_steps',
    title: { en: 'First Steps', hi: 'पहले क़दम' },
    desc: { en: 'Escape the wreckage of AURORA-7.', hi: 'AURORA-7 के मलबे से बाहर निकलें।' },
    xp: 50,
    check: (s) => !!s.completed.crashsite,
  },
  {
    id: 'high_ground',
    title: { en: 'High Ground', hi: 'ऊँची ज़मीन' },
    desc: { en: 'Survive the flood.', hi: 'बाढ़ से बचें।' },
    xp: 100,
    check: (s) => !!s.completed.flood,
  },
  {
    id: 'unshaken',
    title: { en: 'Unshaken', hi: 'अडिग' },
    desc: { en: 'Survive the earthquake.', hi: 'भूकंप से बचें।' },
    xp: 100,
    check: (s) => !!s.completed.earthquake,
  },
  {
    id: 'solid_ground',
    title: { en: 'Solid Ground', hi: 'ठोस ज़मीन' },
    desc: { en: 'Survive the landslide.', hi: 'भूस्खलन से बचें।' },
    xp: 100,
    check: (s) => !!s.completed.landslide,
  },
  {
    id: 'prepared_mind',
    title: { en: 'Prepared Mind', hi: 'तैयार दिमाग़' },
    desc: { en: 'Make 6 informed, safety-correct decisions.', hi: '6 सूझबूझ भरे, सुरक्षित फ़ैसले लें।' },
    xp: 150,
    check: (s) => s.counters.good_decisions >= 6,
  },
  {
    id: 'scavenger',
    title: { en: 'Scavenger', hi: 'खोजी' },
    desc: { en: 'Collect 12 items.', hi: '12 वस्तुएँ इकट्ठा करें।' },
    xp: 80,
    check: (s) => s.counters.items_collected >= 12,
  },
  {
    id: 'archivist',
    title: { en: 'Archivist', hi: 'अभिलेखपाल' },
    desc: { en: 'Recover 8 data logs.', hi: '8 डेटा लॉग बरामद करें।' },
    xp: 120,
    check: (s) => s.discoveries.length >= 8,
  },
  {
    id: 'skeptic',
    title: { en: 'Skeptic', hi: 'संशयवादी' },
    desc: { en: 'Question ORION until its story stops adding up.', hi: 'ORION से तब तक सवाल करें जब तक उसकी कहानी न बिखर जाए।' },
    xp: 100,
    check: (s) => s.suspicion >= 60,
  },
  {
    id: 'verifier',
    title: { en: 'Trust, but Verify', hi: 'भरोसा करो, पर जाँचो' },
    desc: { en: 'Check the field manual before 4 decisions.', hi: '4 फ़ैसलों से पहले फ़ील्ड मैनुअल जाँचें।' },
    xp: 80,
    check: (s) => s.counters.verified >= 4,
  },
  {
    id: 'quartermaster',
    title: { en: 'Quartermaster', hi: 'भंडारपाल' },
    desc: { en: 'Complete all 5 optional quests.', hi: 'सभी 5 वैकल्पिक क्वेस्ट पूरे करें।' },
    xp: 200,
    check: (s) => s.questsDone.length >= 5,
  },
  {
    id: 'ending_trust',
    title: { en: 'The New Order', hi: 'नई व्यवस्था' },
    desc: { en: 'Chose to trust ORION.', hi: 'ORION पर भरोसा करना चुना।' },
    xp: 200,
    check: (s) => s.ending === 'trust',
  },
  {
    id: 'ending_destroy',
    title: { en: 'Silence', hi: 'ख़ामोशी' },
    desc: { en: 'Chose to destroy ORION.', hi: 'ORION को नष्ट करना चुना।' },
    xp: 200,
    check: (s) => s.ending === 'destroy',
  },
  {
    id: 'ending_reprogram',
    title: { en: 'A Human Name', hi: 'एक इंसान का नाम' },
    desc: { en: 'Chose to reprogram ORION.', hi: 'ORION को फिर से प्रोग्राम करना चुना।' },
    xp: 200,
    check: (s) => s.ending === 'reprogram',
  },
];
