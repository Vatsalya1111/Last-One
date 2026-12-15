import type { Decision } from '../../engine/types';

const SLIDE_MANUAL = {
  en: 'Field Manual §6 — Landslides: Warning signs are rumbling, cracking trees, tilting poles and sudden muddy water. Move quickly out of the slide path to the side — never downhill in front of it. Stay out of gullies and river channels. Do not cross damaged bridges or roads. If you cannot escape, take shelter behind solid rock and curl into a ball protecting your head.',
  hi: 'फ़ील्ड मैनुअल §6 — भूस्खलन: चेतावनी संकेत हैं गड़गड़ाहट, चटकते पेड़, झुकते खंभे और अचानक मटमैला पानी। ढलान के रास्ते से तेज़ी से बगल में हटें — कभी उसके आगे नीचे की ओर नहीं। नालों और नदी के रास्तों से दूर रहें। क्षतिग्रस्त पुल या सड़कें पार न करें। बच न सकें तो ठोस चट्टान के पीछे शरण लें और सिर बचाते हुए गेंद की तरह सिमट जाएँ।',
};

const decisions: Record<string, Decision> = {
  fork: {
    id: 'fork',
    once: true,
    timeLimit: 12,
    defaultOption: 'watch',
    title: { en: 'THE SLOPE IS MOVING', hi: 'ढलान खिसक रही है' },
    prompt: {
      en: 'A deep rumble. Trees on the slope above crack and lean. Mud and boulders begin to pour down the gully directly ahead of you.',
      hi: 'गहरी गड़गड़ाहट। ऊपर ढलान पर पेड़ चटककर झुकते हैं। ठीक आगे नाले में कीचड़ और पत्थर बहने लगते हैं।',
    },
    orion: {
      optionId: 'sprint',
      reliable: false,
      confidence: 47,
      text: {
        en: 'Sprint across the gully now and take the river bridge. It is the fastest route. Structural confidence forty-seven percent.',
        hi: 'अभी नाला दौड़कर पार करें और नदी का पुल लें। यह सबसे तेज़ रास्ता है। संरचनात्मक विश्वास सैंतालीस प्रतिशत।',
      },
    },
    manual: SLIDE_MANUAL,
    options: [
      {
        id: 'side',
        label: { en: 'Move away from the slide path, to the side', hi: 'भूस्खलन के रास्ते से बगल में हटें' },
        time: 3,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You scramble sideways onto stable ground as the first wave of mud thunders past where you stood.',
              hi: 'आप बगल में स्थिर ज़मीन पर चढ़ जाते हैं, और कीचड़ की पहली लहर वहाँ से गरजती गुज़रती है जहाँ आप खड़े थे।',
            },
            effects: { xp: 60, energy: -6 },
            teleport: { x: 300, y: 620 },
            then: [
              { type: 'objective', text: { en: 'Find a safe way across the river — avoid the gully.', hi: 'नदी पार करने का सुरक्षित रास्ता खोजें — नाले से बचें।' } },
            ],
            insight: {
              en: 'Moving perpendicular to the flow — out of the path, not downhill ahead of it — is the key landslide survival action.',
              hi: 'बहाव के लंबवत हटना — रास्ते से बाहर, उसके आगे नीचे की ओर नहीं — भूस्खलन से बचने का मुख्य उपाय है।',
            },
          },
        ],
      },
      {
        id: 'route',
        label: { en: 'Search for an alternative route', hi: 'वैकल्पिक रास्ता खोजें' },
        time: 6,
        favours: { items: ['navigator'] },
        outcomes: [
          {
            when: { items: ['navigator'] },
            quality: 'good',
            text: {
              en: 'Your repaired navigator overlays an old survey: a stone weir crosses the river far to the south, well clear of the slope. ORION never mentioned it. The route is marked and cleared on your map.',
              hi: 'आपका ठीक किया नेविगेटर एक पुराना सर्वे दिखाता है: दक्षिण में दूर एक पत्थर का बाँध नदी पार करता है, ढलान से काफ़ी दूर। ORION ने कभी इसका ज़िक्र नहीं किया। रास्ता नक्शे पर चिह्नित है।',
            },
            effects: { xp: 80, flags: ['route_found'], suspicion: 8 },
            teleport: { x: 300, y: 620 },
            then: [{ type: 'objective', text: { en: 'Follow the marked route south to the stone weir and cross the river.', hi: 'चिह्नित रास्ते से दक्षिण में पत्थर के बाँध तक जाएँ और नदी पार करें।' } }],
            insight: {
              en: 'Independent information — maps, official alerts, local knowledge — lets you check any single source of advice, human or machine.',
              hi: 'स्वतंत्र जानकारी — नक्शे, आधिकारिक चेतावनियाँ, स्थानीय ज्ञान — किसी भी एक सलाह स्रोत को, इंसान हो या मशीन, जाँचने देती है।',
            },
          },
          {
            quality: 'risky',
            text: {
              en: 'You back away and climb a boulder to look around. It costs precious time, but through the rain you spot a stone weir far to the south.',
              hi: 'आप पीछे हटकर एक पत्थर पर चढ़कर देखते हैं। क़ीमती समय जाता है, पर बारिश के बीच दक्षिण में दूर एक पत्थर का बाँध दिखता है।',
            },
            effects: { xp: 40, energy: -10, hazard: 15 },
            teleport: { x: 300, y: 620 },
            then: [{ type: 'objective', text: { en: 'Head south to the stone weir and cross the river.', hi: 'दक्षिण में पत्थर के बाँध तक जाएँ और नदी पार करें।' } }],
          },
        ],
      },
      {
        id: 'sprint',
        label: { en: 'Sprint across the gully toward the bridge', hi: 'नाला दौड़कर पुल की ओर पार करें' },
        time: 5,
        favours: { minStamina: 75, notInjured: ['leg'] },
        outcomes: [
          {
            when: { minStamina: 75, notInjured: ['leg'] },
            quality: 'risky',
            text: {
              en: 'You run as you have never run. The front of the slide takes the trail one stride behind you and a stone the size of a football glances off your hip. You are across. You would not do it twice.',
              hi: 'आप ऐसे दौड़ते हैं जैसे कभी नहीं दौड़े। भूस्खलन का अगला सिरा एक क़दम पीछे रास्ते को निगल जाता है और फ़ुटबॉल जितना पत्थर कूल्हे से छूकर निकलता है। आप पार हैं। दोबारा ऐसा नहीं करेंगे।',
            },
            effects: { health: -12, energy: -16, hazard: 5, xp: 20 },
            teleport: { x: 1060, y: 650 },
            insight: {
              en: 'It worked because you were rested, and because you were lucky with the timing. Debris flows can outrun anyone. The way out is to the side.',
              hi: 'यह इसलिए हो पाया कि आप थके नहीं थे और समय ने साथ दिया। मलबे का बहाव किसी से भी तेज़ हो सकता है। बचने का रास्ता बगल में है।',
            },
          },
          {
            quality: 'bad',
            text: {
              en: 'Halfway across, mud grabs your legs to the knee and a tumbling boulder clips your side. You drag yourself out on the far side, shaking.',
              hi: 'आधे रास्ते में कीचड़ आपके घुटनों तक पकड़ लेता है और लुढ़कता पत्थर आपकी बगल से टकराता है। काँपते हुए आप दूसरी ओर निकलते हैं।',
            },
            effects: { health: -20, injuries: ['leg'], energy: -15, hazard: 5 },
            teleport: { x: 1060, y: 650 },
            insight: {
              en: 'Never try to outrun or cross a landslide path — debris flows can move faster than you can run. Get out of the path to the side.',
              hi: 'भूस्खलन के रास्ते को पार करने या उससे तेज़ भागने की कोशिश न करें — मलबे का बहाव आपकी दौड़ से तेज़ हो सकता है। बगल में रास्ते से बाहर हटें।',
            },
          },
        ],
      },
      {
        id: 'shelter',
        label: { en: 'Take shelter under the rock overhang, away from the slope', hi: 'ढलान से दूर चट्टानी छज्जे के नीचे शरण लें' },
        time: 5,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You press yourself deep under the overhang. The slide roars down the gully beside you, then rumbles on toward the river.',
              hi: 'आप छज्जे के नीचे गहराई में दुबक जाते हैं। भूस्खलन बगल के नाले में गरजता हुआ नदी की ओर बढ़ता है।',
            },
            effects: { xp: 50 },
            teleport: { x: 450, y: 950 },
            then: [
              { type: 'objective', text: { en: 'When the slide stops, find a safe way across the river.', hi: 'भूस्खलन रुकने पर नदी पार करने का सुरक्षित रास्ता खोजें।' } },
            ],
            insight: {
              en: 'If you cannot get out of the path, the best protection is solid shelter well away from the slope, protecting your head.',
              hi: 'अगर रास्ते से बाहर न निकल सकें, तो ढलान से दूर ठोस आश्रय सबसे अच्छी सुरक्षा है, सिर बचाते हुए।',
            },
          },
        ],
      },
      {
        id: 'watch',
        label: { en: 'Stay on the trail and watch', hi: 'रास्ते पर रुककर देखें' },
        time: 4,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'You hesitate too long. A spray of rocks and mud knocks you off your feet before you stumble back out of the way.',
              hi: 'आप बहुत देर हिचकिचाते हैं। पत्थरों और कीचड़ की बौछार आपको गिरा देती है, फिर आप लड़खड़ाते हुए हटते हैं।',
            },
            effects: { health: -12, injuries: ['cut'] },
            teleport: { x: 300, y: 650 },
            insight: {
              en: 'Landslides give little warning. At the first rumble or cracking sound, act immediately.',
              hi: 'भूस्खलन बहुत कम चेतावनी देते हैं। पहली गड़गड़ाहट या चटकने की आवाज़ पर तुरंत कार्रवाई करें।',
            },
          },
        ],
      },
    ],
  },

  bunker: {
    id: 'bunker',
    dismissable: true,
    title: { en: 'The bunker', hi: 'बंकर' },
    prompt: {
      en: 'Twelve bunks under solid rock, off to the side of the slope. The hatch has a wheel on the inside.',
      hi: 'ढलान से हटकर, ठोस चट्टान के नीचे बारह बिस्तर। हैच के अंदर की तरफ़ एक पहिया लगा है।',
    },
    options: [
      {
        id: 'wait',
        label: { en: 'Close the hatch, lie down and wait it out', hi: 'हैच बंद करें, लेटें और गुज़रने का इंतज़ार करें' },
        detail: { en: 'You recover. Time passes outside.', hi: 'आपकी ताक़त लौटती है। बाहर समय बीतता है।' },
        time: 40,
        outcomes: [
          {
            when: { flags: ['rumble'] },
            quality: 'good',
            text: {
              en: 'The wheel turns and the world goes quiet. Somewhere above, the mountain moves for a long time. Dust falls from the ceiling. The rock holds.',
              hi: 'पहिया घूमता है और सब शांत हो जाता है। ऊपर कहीं पहाड़ देर तक खिसकता रहता है। छत से धूल गिरती है। चट्टान टिकी रहती है।',
            },
            effects: { energy: 25, health: 8, xp: 40, flags: ['bunker_rested'] },
            insight: {
              en: 'During a landslide, strong shelter that lies out of its path is worth more than distance covered. Stay put until the ground has been still for a while.',
              hi: 'भूस्खलन के दौरान उसके रास्ते से हटकर मज़बूत आश्रय, तय की गई दूरी से ज़्यादा काम का है। ज़मीन कुछ देर स्थिर रहने तक वहीं रुकें।',
            },
          },
          {
            quality: 'good',
            text: {
              en: 'You sleep for the first time since the crash. Nothing moves outside yet, but now you know where to run when it does.',
              hi: 'दुर्घटना के बाद आप पहली बार सोते हैं। बाहर अभी कुछ नहीं हिला, पर अब आप जानते हैं कि हिलने पर कहाँ भागना है।',
            },
            effects: { energy: 25, health: 8, xp: 20, flags: ['bunker_rested'] },
            insight: {
              en: 'Find your shelter before you need it. In a real emergency there is no time left to look.',
              hi: 'ज़रूरत पड़ने से पहले अपना आश्रय खोज लें। असली आपात स्थिति में खोजने का समय नहीं होता।',
            },
          },
        ],
      },
      {
        id: 'later',
        label: { en: 'Not now', hi: 'अभी नहीं' },
        outcomes: [{ quality: 'risky', text: { en: 'You stay on your feet.', hi: 'आप खड़े रहते हैं।' }, effects: {} }],
      },
    ],
  },

  bridge: {
    id: 'bridge',
    dismissable: true,
    title: { en: 'The Damaged Bridge', hi: 'क्षतिग्रस्त पुल' },
    prompt: {
      en: 'The suspension bridge sags toward the water. Two cables have snapped; planks are missing. Below, the river is a brown torrent full of trees.',
      hi: 'झूला पुल पानी की ओर झुका है। दो केबल टूट चुकी हैं; तख़्ते गायब हैं। नीचे नदी पेड़ों से भरी भूरी तेज़ धारा है।',
    },
    orion: {
      optionId: 'cross',
      reliable: false,
      confidence: 47,
      text: { en: 'Cross now. Hesitation is the greater risk.', hi: 'अभी पार करें। हिचकिचाहट बड़ा ख़तरा है।' },
    },
    manual: SLIDE_MANUAL,
    options: [
      {
        id: 'cross',
        label: { en: 'Cross the damaged bridge', hi: 'क्षतिग्रस्त पुल पार करें' },
        time: 14,
        favours: { items: ['rope'] },
        outcomes: [
          {
            when: { items: ['rope'] },
            quality: 'risky',
            text: {
              en: 'You lash yourself to the last good cable and edge across. Behind you the deck tears free and is swept away. You made it — barely.',
              hi: 'आप ख़ुद को आख़िरी अच्छी केबल से बाँधकर धीरे-धीरे पार करते हैं। पीछे पुल का हिस्सा टूटकर बह जाता है। आप बच निकले — मुश्किल से।',
            },
            effects: { health: -10, energy: -10, flags: ['bridge_done'] },
            teleport: { x: 1320, y: 650 },
            insight: {
              en: 'Damaged bridges can fail without warning, and swollen rivers carry debris that is deadly. Use a safer crossing whenever one exists.',
              hi: 'क्षतिग्रस्त पुल बिना चेतावनी के गिर सकते हैं, और उफनती नदियाँ जानलेवा मलबा बहाती हैं। सुरक्षित रास्ता हो तो उसी का उपयोग करें।',
            },
          },
          {
            quality: 'bad',
            text: {
              en: 'Halfway across, the deck rips loose. You are thrown into the shallows, battered by debris, and drag yourself onto the far bank.',
              hi: 'आधे रास्ते में पुल का हिस्सा टूट जाता है। आप उथले पानी में गिरते हैं, मलबे से चोट खाते हैं, और घिसटते हुए दूसरे किनारे पहुँचते हैं।',
            },
            effects: { health: -28, energy: -15, injuries: ['lungs'], flags: ['bridge_done'] },
            teleport: { x: 1320, y: 700 },
            insight: {
              en: 'Never cross damaged bridges or flooded rivers. A slower, safer route is always better.',
              hi: 'क्षतिग्रस्त पुल या उफनती नदी कभी पार न करें। धीमा, सुरक्षित रास्ता हमेशा बेहतर है।',
            },
          },
        ],
      },
      {
        id: 'back',
        label: { en: 'Turn back and find another crossing', hi: 'लौटकर दूसरा रास्ता खोजें' },
        time: 0,
        outcomes: [
          {
            quality: 'good',
            text: { en: 'You step back from the edge. ORION is silent for a moment. "...Recalculating."', hi: 'आप किनारे से पीछे हटते हैं। ORION एक पल चुप रहता है। "...पुनर्गणना।"' },
            effects: { xp: 30, suspicion: 4 },
            insight: {
              en: 'Questioning advice — even confident advice — is part of good preparedness.',
              hi: 'सलाह पर सवाल उठाना — भरोसे से दी गई सलाह पर भी — अच्छी तैयारी का हिस्सा है।',
            },
          },
        ],
      },
    ],
  },

  weir: {
    id: 'weir',
    dismissable: true,
    title: { en: 'Stone Weir', hi: 'पत्थर का बाँध' },
    prompt: {
      en: 'An old stone weir spans the river here, far from the slope. Fallen rubble blocks the near end.',
      hi: 'यहाँ एक पुराना पत्थर का बाँध नदी के पार जाता है, ढलान से दूर। पास वाले सिरे पर मलबा पड़ा है।',
    },
    manual: SLIDE_MANUAL,
    options: [
      {
        id: 'rope',
        label: { en: 'Rig your rope and climb over the rubble', hi: 'रस्सी लगाकर मलबे के ऊपर से चढ़ें' },
        requires: { items: ['rope'] },
        time: 9,
        outcomes: [
          {
            quality: 'good',
            text: { en: 'With the rope anchored, you are over the rubble and onto the weir in a minute.', hi: 'रस्सी बाँधकर एक मिनट में आप मलबे के ऊपर से बाँध पर पहुँच जाते हैं।' },
            effects: { energy: -6, xp: 50, flags: ['route_found'] },
            insight: {
              en: 'A longer route away from the hazard is the safe choice. Rope and basic gear make safe routes faster.',
              hi: 'ख़तरे से दूर लंबा रास्ता सुरक्षित विकल्प है। रस्सी और बुनियादी उपकरण सुरक्षित रास्तों को तेज़ बनाते हैं।',
            },
          },
        ],
      },
      {
        id: 'leap',
        label: { en: 'Jump from block to block', hi: 'एक पत्थर से दूसरे पर कूदें' },
        detail: { en: 'Wet stone above fast water.', hi: 'तेज़ पानी के ऊपर गीले पत्थर।' },
        time: 4,
        favours: { minStamina: 60, notInjured: ['leg'] },
        outcomes: [
          {
            when: { minStamina: 60, notInjured: ['leg'] },
            quality: 'good',
            text: {
              en: 'You pick your line, breathe out, and go. Five blocks, five clean landings, and the weir is in front of you.',
              hi: 'आप रास्ता तय करते हैं, साँस छोड़ते हैं और निकल पड़ते हैं। पाँच पत्थर, पाँच सधी छलाँगें, और बाँध सामने है।',
            },
            effects: { energy: -9, xp: 50, flags: ['route_found'] },
            insight: {
              en: 'Plan every foothold before the first jump, and only move on wet rock when you are rested.',
              hi: 'पहली छलाँग से पहले हर क़दम तय करें, और गीली चट्टान पर तभी चलें जब आप थके न हों।',
            },
          },
          {
            quality: 'bad',
            text: {
              en: 'The third block rolls. You go down between the stones with your leg under you and claw your way back to the bank. The rubble still blocks the weir.',
              hi: 'तीसरा पत्थर लुढ़क जाता है। आप पत्थरों के बीच गिरते हैं, पैर नीचे दब जाता है, और घिसटकर किनारे लौटते हैं। मलबा अब भी रास्ता रोके है।',
            },
            effects: { health: -16, energy: -8, injuries: ['leg'] },
            insight: {
              en: 'Tired legs on wet stone are how crossings go wrong. A slower way that always works beats a fast one that might.',
              hi: 'गीले पत्थर पर थके पैर, यहीं से ग़लती शुरू होती है। हमेशा काम आने वाला धीमा रास्ता उस तेज़ रास्ते से बेहतर है जो शायद काम करे।',
            },
          },
        ],
      },
      {
        id: 'clear',
        label: { en: 'Clear the rubble by hand', hi: 'हाथ से मलबा हटाएँ' },
        time: 28,
        favours: { notInjured: ['cut'], minEnergy: 30 },
        outcomes: [
          {
            when: { notInjured: ['cut'], minEnergy: 30 },
            quality: 'good',
            text: { en: 'Exhausting work, but the rubble shifts. The weir is open.', hi: 'थकाने वाला काम, पर मलबा हट जाता है। बाँध का रास्ता खुला है।' },
            effects: { energy: -20, xp: 50, flags: ['route_found'] },
            insight: {
              en: 'A longer route away from the hazard is the safe choice, even when it costs effort.',
              hi: 'ख़तरे से दूर लंबा रास्ता सुरक्षित विकल्प है, भले ही मेहनत लगे।',
            },
          },
          {
            quality: 'risky',
            text: {
              en: 'Every stone comes away slippery with your own blood or sweat. It takes twice as long as it should, and you have nothing left when the last one rolls.',
              hi: 'हर पत्थर आपके ख़ून या पसीने से फिसलता है। दोगुना समय लगता है, और आख़िरी पत्थर हटते-हटते आपमें कुछ नहीं बचता।',
            },
            effects: { energy: -28, health: -8, time: 16, xp: 35, flags: ['route_found'] },
            insight: {
              en: 'Heavy work with an open wound or an empty stomach costs far more. Eat, drink and bandage first if the danger allows it.',
              hi: 'खुले घाव या ख़ाली पेट भारी काम बहुत महँगा पड़ता है। ख़तरा इजाज़त दे तो पहले खाएँ, पिएँ और पट्टी करें।',
            },
          },
        ],
      },
    ],
  },
};

export default decisions;
