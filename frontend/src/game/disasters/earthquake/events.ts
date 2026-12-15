import type { ActionDef, ScenarioEvent } from '../../engine/types';

const mainQuake: ActionDef[] = [
  { type: 'flag', flag: 'quake_on' },
  { type: 'phase', phase: 'shaking' },
  { type: 'startHazard' },
  { type: 'shake', seconds: 22, intensity: 0.008 },
  { type: 'warning', text: { en: 'EARTHQUAKE — MAGNITUDE 6.8', hi: 'भूकंप — तीव्रता 6.8' } },
  { type: 'decision', id: 'quake' },
];

const events: ScenarioEvent[] = [
  {
    id: 'knows_cover',
    trigger: { type: 'flag', flag: 'knows_cover' },
    when: { notFlags: ['quake_on'] },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'A solid table. You are practising for something. If the ground moves: drop, take cover, hold on.',
          hi: 'एक मज़बूत मेज़। आप किसी चीज़ का अभ्यास कर रहे हैं। ज़मीन हिले तो: नीचे झुकें, आड़ लें, पकड़े रहें।',
        },
      },
    ],
  },
  {
    id: 'explore',
    trigger: { type: 'time', at: 6 },
    actions: [
      {
        type: 'orion',
        text: {
          en: 'Search the station. There should be a workbench in the east wing — useful for your damaged nav module.',
          hi: 'स्टेशन की तलाशी लें। पूर्वी हिस्से में एक वर्कबेंच होना चाहिए — आपके क्षतिग्रस्त नेविगेशन मॉड्यूल के लिए उपयोगी।',
        },
      },
    ],
  },
  {
    id: 'foreshock',
    trigger: { type: 'time', at: 24 },
    // Pointless once the main quake has begun, and its short shake would cut the real one off.
    when: { notFlags: ['quake_on', 'quake_over'] },
    actions: [
      { type: 'shake', seconds: 2, intensity: 0.004 },
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'Foreshock, magnitude 3.1. A larger event is likely within minutes. Note where the sturdy tables are.',
          hi: 'पूर्व-झटका, तीव्रता 3.1। कुछ ही मिनटों में बड़ा झटका संभव है। मज़बूत मेज़ें कहाँ हैं, ध्यान रखें।',
        },
      },
    ],
  },
  { id: 'quake_time', trigger: { type: 'time', at: 48 }, when: { notFlags: ['quake_on', 'quake_over'] }, actions: mainQuake },
  {
    id: 'quake_zone',
    trigger: { type: 'zone', rect: { x: 856, y: 116, w: 378, h: 768 } },
    when: { notFlags: ['quake_on', 'quake_over'] },
    actions: mainQuake,
  },
  {
    id: 'quake_end',
    trigger: { type: 'hazard', level: 100 },
    actions: [
      { type: 'stopHazard' },
      { type: 'shake', seconds: 0 },
      { type: 'phase', phase: 'after' },
      { type: 'effects', effects: { clearFlags: ['covered', 'quake_on'], flags: ['quake_over'] } },
      { type: 'objective', text: { en: 'The shaking has stopped. Leave through the east doors to open ground.', hi: 'झटके रुक गए हैं। पूर्वी दरवाज़ों से खुली जगह पर निकलें।' } },
      {
        type: 'orion',
        text: {
          en: 'Shaking has stopped. Structural integrity compromised. Leave the building now — aftershocks are likely.',
          hi: 'झटके रुक गए हैं। ढाँचा कमज़ोर हो चुका है। अभी इमारत छोड़ें — बाद के झटके संभव हैं।',
        },
      },
    ],
  },
  {
    id: 'seismic_read',
    trigger: { type: 'flag', flag: 'read_seismic' },
    actions: [
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'That terminal has been offline for weeks. Its data cannot be trusted.',
          hi: 'वह टर्मिनल हफ़्तों से बंद है। उसके डेटा पर भरोसा नहीं किया जा सकता।',
        },
      },
    ],
  },
  {
    id: 'aftershock',
    trigger: { type: 'zone', rect: { x: 1260, y: 100, w: 300, h: 800 } },
    when: { flags: ['quake_over'] },
    actions: [
      { type: 'warning', text: { en: 'AFTERSHOCK', hi: 'बाद का झटका' } },
      { type: 'shake', seconds: 4, intensity: 0.006 },
      {
        type: 'orion',
        tone: 'warn',
        text: {
          en: 'Aftershock. Stay in the open, away from the buildings and the fissures. Keep moving east.',
          hi: 'बाद का झटका। खुले में रहें, इमारतों और दरारों से दूर। पूर्व की ओर चलते रहें।',
        },
      },
    ],
  },
];

export default events;
