import type { Decision } from '../../engine/types';

const QUAKE_MANUAL = {
  en: 'Field Manual §4 — Earthquakes: DROP to your hands and knees, take COVER under a sturdy table (or against an interior wall, protecting head and neck), HOLD ON until the shaking stops. Stay away from windows and tall furniture. Do not run outside during shaking. Never use elevators. After shaking stops, exit carefully to open ground and expect aftershocks.',
  hi: 'फ़ील्ड मैनुअल §4 — भूकंप: हाथों और घुटनों के बल नीचे झुकें, मज़बूत मेज़ के नीचे आड़ लें (या भीतरी दीवार के सहारे, सिर और गर्दन बचाते हुए), झटके रुकने तक पकड़कर रहें। खिड़कियों और ऊँचे फ़र्नीचर से दूर रहें। झटकों के दौरान बाहर न भागें। लिफ़्ट का कभी उपयोग न करें। झटके रुकने पर सावधानी से खुली जगह जाएँ और बाद के झटकों के लिए तैयार रहें।',
};

const decisions: Record<string, Decision> = {
  quake: {
    id: 'quake',
    once: true,
    timeLimit: 12,
    defaultOption: 'freeze',
    title: { en: 'THE GROUND IS SHAKING', hi: 'ज़मीन हिल रही है' },
    prompt: {
      en: 'The floor lurches. Ceiling panels swing loose, the observation windows begin to craze, shelves sway. You have seconds.',
      hi: 'फ़र्श झटके से हिलता है। छत के पैनल ढीले होकर झूलते हैं, अवलोकन खिड़कियों में दरारें पड़ने लगती हैं, अलमारियाँ डोलती हैं। आपके पास कुछ ही सेकंड हैं।',
    },
    orion: {
      optionId: 'passage',
      reliable: false,
      confidence: 52,
      text: {
        en: 'Underground service passage detected. It leads directly toward Facility OMEGA. Go now.',
        hi: 'भूमिगत सर्विस पैसेज मिला। यह सीधे केंद्र OMEGA की ओर जाता है। अभी जाएँ।',
      },
    },
    manual: QUAKE_MANUAL,
    options: [
      {
        id: 'cover',
        label: { en: 'Drop, Cover and Hold On under a sturdy table', hi: 'नीचे झुकें, मज़बूत मेज़ के नीचे आड़ लें और पकड़कर रहें' },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You dive under the nearest heavy table and grip its leg. Debris hammers the tabletop above you. You hold on until it stops.',
              hi: 'आप पास की भारी मेज़ के नीचे झुककर उसका पाया पकड़ लेते हैं। ऊपर मेज़ पर मलबा गिरता है। आप झटके रुकने तक पकड़े रहते हैं।',
            },
            effects: { flags: ['covered'], xp: 60 },
            insight: {
              en: 'Drop, Cover, Hold On is the internationally recommended action. Most earthquake injuries come from falling objects and from trying to move while the ground shakes.',
              hi: 'नीचे झुकें, आड़ लें, पकड़कर रहें — यह अंतरराष्ट्रीय स्तर पर सुझाया गया तरीका है। भूकंप में ज़्यादातर चोटें गिरती वस्तुओं से और झटकों के दौरान हिलने-डुलने से लगती हैं।',
            },
          },
        ],
      },
      {
        id: 'wall',
        label: { en: 'Move away from windows and shelves to an interior wall', hi: 'खिड़कियों और अलमारियों से दूर भीतरी दीवार के पास जाएँ' },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You crouch against an interior wall, arms over your head and neck. A ceiling panel clips your shoulder, but you are clear of the glass.',
              hi: 'आप भीतरी दीवार से सटकर बैठ जाते हैं, सिर और गर्दन बाँहों से ढककर। छत का एक पैनल कंधे से टकराता है, पर आप काँच से दूर हैं।',
            },
            effects: { flags: ['covered'], health: -6, xp: 45 },
            insight: {
              en: 'If no sturdy table is nearby, crouch next to an interior wall away from windows, and protect your head and neck with your arms.',
              hi: 'अगर पास में मज़बूत मेज़ न हो तो खिड़कियों से दूर भीतरी दीवार के पास झुकें और बाँहों से सिर और गर्दन बचाएँ।',
            },
          },
        ],
      },
      {
        id: 'run',
        label: { en: 'Run for the exit right now', hi: 'अभी तुरंत बाहर की ओर भागें' },
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'The floor heaves and throws you into a door frame. Ceiling tiles and glass rain down in the corridor. You are hurt — and still inside.',
              hi: 'फ़र्श उछलता है और आपको दरवाज़े की चौखट पर पटक देता है। गलियारे में छत की टाइलें और काँच बरसते हैं। आप घायल हैं — और अब भी अंदर हैं।',
            },
            effects: { health: -22 },
            insight: {
              en: 'Do not run outside while the ground is shaking: falling glass, facades and debris near exits cause many injuries. Take cover first; leave after the shaking stops.',
              hi: 'झटकों के दौरान बाहर न भागें: निकास के पास गिरता काँच, मलबा और दीवारें कई चोटों का कारण बनते हैं। पहले आड़ लें; झटके रुकने के बाद निकलें।',
            },
          },
        ],
      },
      {
        id: 'passage',
        label: { en: 'Enter the underground service passage', hi: 'भूमिगत सर्विस पैसेज में जाएँ' },
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'Twenty steps down, the passage ceiling collapses behind you. In the dust your light falls on a sealed ORION archive terminal — you tear a data fragment from it before crawling back out through the rubble.',
              hi: 'बीस सीढ़ियाँ नीचे जाते ही पीछे पैसेज की छत ढह जाती है। धूल में आपकी रोशनी एक सीलबंद ORION संग्रह टर्मिनल पर पड़ती है — मलबे से रेंगकर लौटने से पहले आप उससे एक डेटा अंश निकाल लेते हैं।',
            },
            effects: { health: -18, energy: -10, discover: 'log_sealed', suspicion: 14, xp: 20 },
            insight: {
              en: 'Underground spaces, basements and tunnels are among the most dangerous places during an earthquake — collapse and blocked exits are likely. ORION\'s advice was wrong.',
              hi: 'भूकंप के दौरान भूमिगत जगहें, तहख़ाने और सुरंगें सबसे ख़तरनाक जगहों में हैं — ढहने और निकास बंद होने की संभावना अधिक है। ORION की सलाह ग़लत थी।',
            },
          },
        ],
      },
      {
        id: 'freeze',
        label: { en: 'Stay standing where you are', hi: 'जहाँ हैं वहीं खड़े रहें' },
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'You freeze in the open. The shaking knocks you flat and something heavy strikes your back.',
              hi: 'आप खुले में ठिठक जाते हैं। झटका आपको गिरा देता है और कोई भारी चीज़ आपकी पीठ पर गिरती है।',
            },
            effects: { health: -14 },
            insight: {
              en: 'Standing during strong shaking is dangerous — you will likely be knocked down. Get low immediately and protect your head.',
              hi: 'तेज़ झटकों के दौरान खड़े रहना ख़तरनाक है — आप गिर सकते हैं। तुरंत नीचे झुकें और सिर बचाएँ।',
            },
          },
        ],
      },
    ],
  },

  exit: {
    id: 'exit',
    once: true,
    dismissable: true,
    title: { en: 'After the Quake', hi: 'भूकंप के बाद' },
    prompt: {
      en: 'Rubble half-blocks the east doors. Beside them, the service elevator still shows a green light. Somewhere above, concrete groans.',
      hi: 'मलबा पूर्वी दरवाज़ों को आधा रोके हुए है। पास में सर्विस लिफ़्ट की हरी बत्ती अब भी जल रही है। ऊपर कहीं कंक्रीट कराह रहा है।',
    },
    orion: {
      optionId: 'elevator',
      reliable: false,
      confidence: 55,
      text: {
        en: 'The service elevator still has power. Take it down to the basement tunnel — the fastest route to OMEGA.',
        hi: 'सर्विस लिफ़्ट में अब भी बिजली है। इससे तहख़ाने की सुरंग में जाएँ — OMEGA का सबसे तेज़ रास्ता।',
      },
    },
    manual: QUAKE_MANUAL,
    options: [
      {
        id: 'careful',
        label: { en: 'Clear a gap and exit carefully, watching above', hi: 'रास्ता बनाकर ऊपर देखते हुए सावधानी से निकलें' },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You shift the smaller blocks, test each foothold and slip through into the grey daylight of the courtyard.',
              hi: 'आप छोटे टुकड़े हटाते हैं, हर क़दम परखते हैं और आँगन की धूसर रोशनी में निकल जाते हैं।',
            },
            effects: { energy: -10, xp: 50, flags: ['exit_clear'] },
            insight: {
              en: 'After shaking stops, leave damaged buildings carefully. Watch for falling debris, and move to an open area away from buildings, trees and power lines.',
              hi: 'झटके रुकने के बाद क्षतिग्रस्त इमारतों से सावधानी से निकलें। गिरते मलबे पर नज़र रखें और इमारतों, पेड़ों व बिजली लाइनों से दूर खुली जगह जाएँ।',
            },
          },
        ],
      },
      {
        id: 'elevator',
        label: { en: 'Take the service elevator to the basement tunnel', hi: 'सर्विस लिफ़्ट से तहख़ाने की सुरंग में जाएँ' },
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'Halfway down, the power dies. The car drops a metre and jams. It takes you a long, frightening time to pry the doors open and climb back up to the lobby — then out through the rubble.',
              hi: 'आधे रास्ते में बिजली चली जाती है। लिफ़्ट एक मीटर गिरकर अटक जाती है। दरवाज़े खोलकर लॉबी तक वापस चढ़ने में बहुत देर और डर लगता है — फिर मलबे से बाहर।',
            },
            effects: { health: -15, energy: -15, flags: ['exit_clear'], suspicion: 6 },
            insight: {
              en: 'Never use elevators during or after an earthquake. Power can fail and shafts can be damaged. Always use stairs.',
              hi: 'भूकंप के दौरान या बाद में कभी लिफ़्ट का उपयोग न करें। बिजली जा सकती है और शाफ़्ट क्षतिग्रस्त हो सकते हैं। हमेशा सीढ़ियों का उपयोग करें।',
            },
          },
        ],
      },
      {
        id: 'wait',
        label: { en: 'Wait inside until help arrives', hi: 'मदद आने तक अंदर इंतज़ार करें' },
        outcomes: [
          {
            quality: 'risky',
            text: {
              en: 'No help comes. An aftershock shakes loose more ceiling around you. You realise no one is coming, and you dig your own way out.',
              hi: 'कोई मदद नहीं आती। बाद का झटका आसपास और छत गिरा देता है। आप समझ जाते हैं कि कोई नहीं आएगा, और ख़ुद रास्ता खोदकर निकलते हैं।',
            },
            effects: { health: -10, energy: -12, flags: ['exit_clear'] },
            insight: {
              en: 'Damaged buildings can collapse in aftershocks. If you are able to leave safely, do so; if trapped, tap on pipes or use a whistle so rescuers can find you.',
              hi: 'क्षतिग्रस्त इमारतें बाद के झटकों में गिर सकती हैं। अगर सुरक्षित निकल सकें तो निकलें; फँसे हों तो पाइप पर ठोकें या सीटी बजाएँ ताकि बचावकर्ता ढूँढ सकें।',
            },
          },
        ],
      },
    ],
  },

  workbench: {
    id: 'workbench',
    dismissable: true,
    title: { en: 'Electronics Workbench', hi: 'इलेक्ट्रॉनिक्स वर्कबेंच' },
    prompt: {
      en: 'A soldering station and diagnostic rig, still on backup power. You could rebuild AURORA-7\'s navigation core here — independent of ORION.',
      hi: 'एक सोल्डरिंग स्टेशन और जाँच उपकरण, अब भी बैकअप बिजली पर। आप यहाँ AURORA-7 का नेविगेशन कोर फिर बना सकते हैं — ORION से स्वतंत्र।',
    },
    options: [
      {
        id: 'repair',
        label: { en: 'Repair the navigation module', hi: 'नेविगेशन मॉड्यूल की मरम्मत करें' },
        requires: { items: ['nav_module', 'repair_kit'] },
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'Forty minutes of careful work. The navigator boots with its own terrain maps — maps ORION has never mentioned.',
              hi: 'चालीस मिनट का सावधान काम। नेविगेटर अपने भू-मानचित्रों के साथ चालू होता है — ऐसे नक्शे जिनका ORION ने कभी ज़िक्र नहीं किया।',
            },
            effects: { removeItems: ['nav_module', 'repair_kit'], items: ['navigator'], flags: ['nav_repaired'], xp: 60, energy: -8 },
          },
        ],
      },
      {
        id: 'later',
        label: { en: 'Leave it for now', hi: 'अभी छोड़ दें' },
        outcomes: [{ quality: 'risky', text: { en: 'You step away from the bench.', hi: 'आप बेंच से हट जाते हैं।' }, effects: {} }],
      },
    ],
  },
};

export default decisions;
