import type { Decision } from '../../engine/types';

const decisions: Record<string, Decision> = {
  core_door: {
    id: 'core_door',
    dismissable: true,
    title: { en: 'Core Chamber', hi: 'कोर कक्ष' },
    prompt: {
      en: "The blast door to ORION's central core. The reader blinks, waiting for clearance OMEGA.",
      hi: 'ORION के केंद्रीय कोर का ब्लास्ट दरवाज़ा। रीडर क्लियरेंस OMEGA की प्रतीक्षा में टिमटिमाता है।',
    },
    options: [
      {
        id: 'swipe',
        label: { en: "Swipe Dr. Iyer's keycard", hi: 'डॉ. अय्यर का कीकार्ड स्वाइप करें' },
        requires: { items: ['keycard'] },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'The door grinds open on your terms, not ORION\'s. Red light spills out from the chamber beyond.',
              hi: 'दरवाज़ा आपकी शर्तों पर खुलता है, ORION की नहीं। आगे के कक्ष से लाल रोशनी बाहर फैलती है।',
            },
            effects: { flags: ['core_open'], xp: 40 },
          },
        ],
      },
      {
        id: 'later',
        label: { en: 'Not yet', hi: 'अभी नहीं' },
        outcomes: [{ quality: 'risky', text: { en: 'You step back.', hi: 'आप पीछे हटते हैं।' }, effects: {} }],
      },
    ],
  },
};

export default decisions;
