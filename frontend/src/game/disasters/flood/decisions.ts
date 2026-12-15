import type { Decision } from '../../engine/types';

const FLOOD_MANUAL = {
  en: 'Field Manual §3 — Floods: Move to higher ground immediately. Never walk, swim or drive through moving water: 15 cm can knock you down, 30 cm can float a car. Avoid downed power lines. Do not shelter in a closed building or attic without an exit to the roof.',
  hi: 'फ़ील्ड मैनुअल §3 — बाढ़: तुरंत ऊँची ज़मीन पर जाएँ। बहते पानी में कभी न चलें, न तैरें, न गाड़ी चलाएँ: 15 सेमी पानी आपको गिरा सकता है, 30 सेमी कार को बहा सकता है। गिरी बिजली लाइनों से दूर रहें। छत तक निकास के बिना किसी बंद इमारत या अटारी में शरण न लें।',
};

const decisions: Record<string, Decision> = {
  vehicle: {
    id: 'vehicle',
    dismissable: true,
    title: { en: 'Emergency Vehicle', hi: 'आपातकालीन वाहन' },
    prompt: {
      en: 'An ambulance sits abandoned, keys still in the ignition, rear doors ajar. Medical lockers inside. Water is pooling around the tyres.',
      hi: 'एक एम्बुलेंस छोड़ी हुई पड़ी है, चाबी इग्निशन में, पीछे के दरवाज़े आधे खुले। अंदर मेडिकल लॉकर। टायरों के चारों ओर पानी जमा हो रहा है।',
    },
    orion: {
      optionId: 'drive',
      reliable: false,
      confidence: 46,
      text: { en: 'The vehicle could outrun the water. Fastest exit route.', hi: 'वाहन पानी से तेज़ निकल सकता है। सबसे तेज़ निकास मार्ग।' },
    },
    manual: FLOOD_MANUAL,
    options: [
      {
        id: 'search',
        label: { en: 'Search the lockers quickly', hi: 'जल्दी से लॉकरों की तलाशी लें' },
        detail: { en: 'Useful gear, but it costs time.', hi: 'उपयोगी सामान, पर समय लगेगा।' },
        time: 20,
        outcomes: [
          {
            when: { items: ['flashlight'] },
            quality: 'risky',
            text: {
              en: 'You find a life jacket and a comm array fragment. Your flashlight catches a signal flare under the seat. Outside, the water has risen noticeably.',
              hi: 'आपको लाइफ़ जैकेट और संचार ऐरे का टुकड़ा मिलता है। टॉर्च की रोशनी में सीट के नीचे सिग्नल फ़्लेयर दिखता है। बाहर पानी काफ़ी बढ़ गया है।',
            },
            effects: { items: ['life_jacket', 'comm_part', 'flare'], hazard: 12, xp: 40, flags: ['car_done'] },
            insight: {
              en: 'Grabbing supplies can help — but only when it does not delay evacuation. Keep a ready-to-go emergency kit at home so you never have to search during a disaster.',
              hi: 'सामान लेना मदद कर सकता है — पर तभी जब निकासी में देरी न हो। घर पर तैयार आपातकालीन किट रखें ताकि आपदा के दौरान खोजना न पड़े।',
            },
          },
          {
            quality: 'risky',
            text: {
              en: 'In the dark you find a life jacket and a comm array fragment. Outside, the water has risen noticeably.',
              hi: 'अंधेरे में आपको लाइफ़ जैकेट और संचार ऐरे का टुकड़ा मिलता है। बाहर पानी काफ़ी बढ़ गया है।',
            },
            effects: { items: ['life_jacket', 'comm_part'], hazard: 12, xp: 30, flags: ['car_done'] },
            insight: {
              en: 'Grabbing supplies can help — but only when it does not delay evacuation. Keep a ready-to-go emergency kit at home.',
              hi: 'सामान लेना मदद कर सकता है — पर तभी जब निकासी में देरी न हो। घर पर तैयार आपातकालीन किट रखें।',
            },
          },
        ],
      },
      {
        id: 'drive',
        label: { en: 'Drive the ambulance out through the flooded street', hi: 'बाढ़ वाली सड़क से एम्बुलेंस चलाकर निकलें' },
        time: 12,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'Thirty metres in, the current lifts the rear wheels. The engine stalls and the ambulance slews sideways. You smash the window and crawl out, bruised and soaked.',
              hi: 'तीस मीटर बाद धारा पिछले पहियों को उठा देती है। इंजन बंद हो जाता है और एम्बुलेंस तिरछी हो जाती है। आप खिड़की तोड़कर चोटिल और भीगे हुए बाहर निकलते हैं।',
            },
            effects: { health: -20, injuries: ['cut'], energy: -10, hazard: 8, flags: ['car_done'] },
            insight: {
              en: 'Turn around, don\'t drown: just 30 cm of moving water can float most cars. Most flood deaths happen in vehicles. Never drive into flood water.',
              hi: 'मुड़ जाएँ, डूबें नहीं: सिर्फ़ 30 सेमी बहता पानी ज़्यादातर कारों को बहा सकता है। बाढ़ में ज़्यादातर मौतें वाहनों में होती हैं। बाढ़ के पानी में कभी गाड़ी न चलाएँ।',
            },
          },
        ],
      },
      {
        id: 'leave',
        label: { en: 'Leave it — head for high ground', hi: 'छोड़ दें — ऊँची ज़मीन की ओर चलें' },
        time: 0,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You leave the ambulance behind. Every second counts now.',
              hi: 'आप एम्बुलेंस पीछे छोड़ देते हैं। अब हर सेकंड क़ीमती है।',
            },
            effects: {},
            insight: {
              en: 'When a flood warning is issued, evacuate immediately. Possessions can be replaced; you cannot.',
              hi: 'बाढ़ की चेतावनी मिलते ही तुरंत निकलें। सामान बदला जा सकता है; आप नहीं।',
            },
          },
        ],
      },
    ],
  },

  climb: {
    id: 'climb',
    dismissable: true,
    title: { en: 'Fire Escape', hi: 'फ़ायर एस्केप' },
    prompt: {
      en: 'A rusted fire escape climbs the apartment block to the roof. From the top, a narrow maintenance bridge runs toward the ridge.',
      hi: 'एक जंग लगी फ़ायर एस्केप अपार्टमेंट ब्लॉक से छत तक जाती है। ऊपर से एक संकरा रखरखाव पुल पहाड़ी की ओर जाता है।',
    },
    orion: {
      optionId: 'up',
      reliable: true,
      confidence: 71,
      text: { en: 'Elevation buys time. Climb.', hi: 'ऊँचाई समय देती है। चढ़िए।' },
    },
    manual: FLOOD_MANUAL,
    options: [
      {
        id: 'up',
        label: { en: 'Climb the building', hi: 'इमारत पर चढ़ें' },
        detail: { en: 'Immediate safety; costs energy. You will need a way off the roof.', hi: 'तुरंत सुरक्षा; ऊर्जा लगेगी। छत से निकलने का रास्ता चाहिए होगा।' },
        time: 8,
        favours: { notInjured: ['cut', 'leg'] },
        outcomes: [
          {
            when: { notInjured: ['cut', 'leg'] },
            quality: 'good',
            text: {
              en: 'Your arms burn as you haul yourself up the last rungs. Below, brown water swallows the street.',
              hi: 'आख़िरी डंडों पर चढ़ते हुए आपकी बाँहें जलने लगती हैं। नीचे भूरा पानी सड़क निगल रहा है।',
            },
            effects: { energy: -15, xp: 30 },
            teleport: { x: 430, y: 560 },
            insight: {
              en: 'If you are trapped, go to the highest level of a building — the roof, not a closed attic — so you can signal for help and are not trapped by rising water.',
              hi: 'अगर आप फँस जाएँ तो इमारत के सबसे ऊँचे स्तर पर जाएँ — छत पर, बंद अटारी में नहीं — ताकि मदद के लिए संकेत दे सकें और बढ़ते पानी में न फँसें।',
            },
          },
          {
            quality: 'risky',
            text: {
              en: 'Your injury makes every rung a fight. Twice you nearly let go. You roll onto the roof shaking, with the street already under water.',
              hi: 'आपकी चोट हर डंडे को जंग बना देती है। दो बार हाथ छूटते-छूटते बचता है। आप काँपते हुए छत पर पहुँचते हैं, सड़क पहले ही डूब चुकी है।',
            },
            effects: { energy: -26, health: -8, time: 10, xp: 25 },
            teleport: { x: 430, y: 560 },
            insight: {
              en: 'An untreated injury turns an easy escape into a dangerous one. Treat wounds as soon as you are out of immediate danger.',
              hi: 'बिना इलाज की चोट आसान बचाव को ख़तरनाक बना देती है। तत्काल ख़तरे से निकलते ही घाव का इलाज करें।',
            },
          },
        ],
      },
      {
        id: 'no',
        label: { en: 'Not yet', hi: 'अभी नहीं' },
        time: 0,
        outcomes: [{ quality: 'risky', text: { en: 'You step back from the ladder.', hi: 'आप सीढ़ी से पीछे हट जाते हैं।' }, effects: {} }],
      },
    ],
  },

  roof: {
    id: 'roof',
    dismissable: true,
    title: { en: 'The Rooftop', hi: 'छत' },
    prompt: {
      en: 'The maintenance bridge is a rusted steel catwalk with missing planks. The water is still climbing the walls below you.',
      hi: 'रखरखाव पुल जंग लगा स्टील का रास्ता है जिसके कुछ तख़्ते गायब हैं। नीचे दीवारों पर पानी अब भी चढ़ रहा है।',
    },
    orion: {
      optionId: 'wait',
      reliable: false,
      confidence: 38,
      text: {
        en: 'Historical models suggest the water will recede within the hour. Waiting conserves energy.',
        hi: 'ऐतिहासिक मॉडल बताते हैं कि पानी एक घंटे में उतर जाएगा। इंतज़ार करने से ऊर्जा बचेगी।',
      },
    },
    manual: FLOOD_MANUAL,
    options: [
      {
        id: 'cross',
        label: { en: 'Cross the maintenance bridge to the ridge', hi: 'रखरखाव पुल से पहाड़ी तक पार करें' },
        time: 12,
        favours: { items: ['rope'] },
        outcomes: [
          {
            when: { items: ['rope'] },
            quality: 'good',
            text: { en: 'You clip your rope to the rail and cross plank by plank. Solid rock under your boots at last.', hi: 'आप रस्सी रेलिंग से बाँधकर तख़्ता-दर-तख़्ता पार करते हैं। आख़िरकार पैरों के नीचे ठोस चट्टान।' },
            effects: { energy: -6, xp: 40, flags: ['bridge_secured'] },
            insight: {
              en: 'Moving to safety by a dry, elevated route is always better than waiting for floodwater to recede.',
              hi: 'सूखे, ऊँचे रास्ते से सुरक्षित स्थान पर जाना बाढ़ के पानी के उतरने का इंतज़ार करने से हमेशा बेहतर है।',
            },
          },
          {
            quality: 'good',
            text: {
              en: 'A rotten plank gives way; you catch the rail and drag yourself across, bruised but alive.',
              hi: 'एक सड़ा तख़्ता टूट जाता है; आप रेलिंग पकड़ लेते हैं और चोटिल पर ज़िंदा पार निकल जाते हैं।',
            },
            effects: { energy: -12, health: -8, xp: 40, flags: ['bridge_secured'] },
            insight: {
              en: 'Moving to safety by a dry, elevated route is better than waiting for floodwater to recede. Test each step on damaged structures.',
              hi: 'सूखे, ऊँचे रास्ते से सुरक्षित स्थान पर जाना पानी उतरने के इंतज़ार से बेहतर है। क्षतिग्रस्त ढाँचों पर हर क़दम परखें।',
            },
          },
        ],
      },
      {
        id: 'wait',
        label: { en: 'Wait on the roof for the water to recede', hi: 'पानी उतरने तक छत पर इंतज़ार करें' },
        time: 40,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'The water does not recede. It climbs past the third floor and laps at the roof edge. ORION: "Model revised." You have lost precious time.',
              hi: 'पानी नहीं उतरता। वह तीसरी मंज़िल पार करके छत के किनारे तक आ जाता है। ORION: "मॉडल संशोधित।" आपने क़ीमती समय खो दिया।',
            },
            effects: { hazard: 22, health: -10, suspicion: 6 },
            insight: {
              en: 'Floodwater can keep rising for hours after rain stops, especially below dams and rivers. If a safe route out exists, take it.',
              hi: 'बारिश रुकने के बाद भी, ख़ासकर बाँधों और नदियों के नीचे, बाढ़ का पानी घंटों बढ़ सकता है। सुरक्षित रास्ता हो तो उसे अपनाएँ।',
            },
          },
        ],
      },
      {
        id: 'flare',
        label: { en: 'Fire a signal flare for rescue', hi: 'बचाव के लिए सिग्नल फ़्लेयर दागें' },
        requires: { items: ['flare'] },
        time: 6,
        outcomes: [
          {
            quality: 'risky',
            text: {
              en: 'The flare arcs red into the storm and dies. No one answers. ORION, quietly: "There is no one left to see it."',
              hi: 'फ़्लेयर तूफ़ान में लाल चाप बनाकर बुझ जाता है। कोई जवाब नहीं आता। ORION, धीरे से: "इसे देखने वाला कोई नहीं बचा।"',
            },
            effects: { removeItems: ['flare'], xp: 20, suspicion: 6 },
            insight: {
              en: 'Signalling (whistle, flashlight, bright cloth) is the right call when trapped — in a real flood, rescuers look for exactly that.',
              hi: 'फँसने पर संकेत देना (सीटी, टॉर्च, चमकीला कपड़ा) सही है — असली बाढ़ में बचावकर्ता यही देखते हैं।',
            },
          },
        ],
      },
    ],
  },

  hall: {
    id: 'hall',
    dismissable: true,
    title: { en: 'Community Hall', hi: 'सामुदायिक भवन' },
    prompt: {
      en: 'The double doors of the community hall stand open. Relief supplies are stacked inside. Water is already flowing across the threshold.',
      hi: 'सामुदायिक भवन के दोहरे दरवाज़े खुले हैं। अंदर राहत सामग्री रखी है। दहलीज़ पर पहले से पानी बह रहा है।',
    },
    manual: FLOOD_MANUAL,
    options: [
      {
        id: 'search',
        label: { en: 'Enter, grab supplies and find another exit', hi: 'अंदर जाएँ, सामान लें और दूसरा निकास खोजें' },
        time: 18,
        favours: { items: ['flashlight'] },
        outcomes: [
          {
            when: { items: ['flashlight'] },
            quality: 'risky',
            text: {
              en: 'Your light finds the side exit before you touch anything. You take a sealed water pack and a radio component and leave the moment the main doors start to swing shut.',
              hi: 'कुछ भी छूने से पहले आपकी टॉर्च बगल का निकास दिखा देती है। आप सीलबंद पानी और एक रेडियो पुर्ज़ा लेते हैं और मुख्य दरवाज़े बंद होते ही निकल जाते हैं।',
            },
            effects: { items: ['water', 'comm_part'], hazard: 10, xp: 35, flags: ['hall_done'] },
            teleport: { x: 960, y: 520 },
            insight: {
              en: 'Find your second exit before you go for anything else. In moving water, the door you came in by may not open again.',
              hi: 'कुछ और करने से पहले दूसरा निकास ढूँढें। बहते पानी में जिस दरवाज़े से आए, वह दोबारा न खुले, ऐसा हो सकता है।',
            },
          },
          {
            quality: 'risky',
            text: {
              en: 'You grab a sealed water pack and a radio component. The current slams the main doors shut behind you — you force a side window and squeeze out, scraped and soaked.',
              hi: 'आप सीलबंद पानी का पैक और एक रेडियो पुर्ज़ा उठाते हैं। धारा मुख्य दरवाज़े बंद कर देती है — आप एक बगल की खिड़की तोड़कर छिलते-भीगते बाहर निकलते हैं।',
            },
            effects: { items: ['water', 'comm_part'], health: -8, injuries: ['cut'], hazard: 10, xp: 30, flags: ['hall_done'] },
            teleport: { x: 960, y: 520 },
            insight: {
              en: 'Entering buildings during a flood is dangerous: currents can jam doors and trap you. Always know a second exit before going in.',
              hi: 'बाढ़ के दौरान इमारतों में जाना ख़तरनाक है: धारा दरवाज़े जाम कर सकती है। अंदर जाने से पहले दूसरा निकास जानें।',
            },
          },
        ],
      },
      {
        id: 'shelter',
        label: { en: 'Shelter inside until the water passes', hi: 'पानी निकलने तक अंदर शरण लें' },
        time: 45,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'The hall fills faster than you thought possible. By the time you find the roof hatch, the water is at your chin. You claw your way out, half-drowned.',
              hi: 'भवन आपकी सोच से कहीं तेज़ भरता है। छत का हैच मिलने तक पानी आपकी ठोड़ी तक है। आप अधमरे होकर बाहर निकलते हैं।',
            },
            effects: { health: -26, injuries: ['lungs'], energy: -15, hazard: 18, flags: ['hall_done'] },
            teleport: { x: 960, y: 520 },
            insight: {
              en: 'Never shelter on low floors or in closed spaces during a flood. Get to the highest ground available.',
              hi: 'बाढ़ के दौरान निचली मंज़िलों या बंद जगहों में कभी शरण न लें। सबसे ऊँची उपलब्ध ज़मीन पर जाएँ।',
            },
          },
        ],
      },
      {
        id: 'skip',
        label: { en: 'Stay outside', hi: 'बाहर ही रहें' },
        time: 0,
        outcomes: [{ quality: 'good', text: { en: 'You keep moving.', hi: 'आप चलते रहते हैं।' }, effects: {} }],
      },
    ],
  },

  trail: {
    id: 'trail',
    dismissable: true,
    once: true,
    title: { en: 'Hill Trail Gate', hi: 'पहाड़ी रास्ते का गेट' },
    prompt: {
      en: 'A locked maintenance gate bars the hill trail up to the ridge. It is chest high, with spikes along the top. The water is still rising behind you.',
      hi: 'एक बंद रखरखाव गेट पहाड़ी तक जाने वाला रास्ता रोकता है। वह छाती जितना ऊँचा है और ऊपर नुकीली सलाख़ें हैं। पीछे पानी अब भी बढ़ रहा है।',
    },
    orion: {
      optionId: 'force',
      reliable: true,
      confidence: 74,
      text: { en: 'The trail is your safest route. Force the gate.', hi: 'रास्ता आपका सबसे सुरक्षित मार्ग है। गेट तोड़ दें।' },
    },
    manual: FLOOD_MANUAL,
    options: [
      {
        id: 'force',
        label: { en: 'Break the lock with a rock', hi: 'पत्थर से ताला तोड़ें' },
        time: 16,
        favours: { notInjured: ['cut'], minEnergy: 25 },
        outcomes: [
          {
            when: { notInjured: ['cut'], minEnergy: 25 },
            quality: 'good',
            text: { en: 'The padlock gives on the third blow. The trail climbs steeply out of the water.', hi: 'तीसरे वार पर ताला टूट जाता है। रास्ता तेज़ी से पानी से ऊपर चढ़ता है।' },
            effects: { energy: -10, xp: 40, flags: ['gate_open'] },
            insight: {
              en: 'Higher ground is the single most important flood rule. Know your evacuation routes before a disaster.',
              hi: 'बाढ़ का सबसे ज़रूरी नियम है ऊँची ज़मीन। आपदा से पहले निकासी के रास्ते जानें।',
            },
          },
          {
            quality: 'risky',
            text: {
              en: 'You have neither the grip nor the strength for this. It takes a dozen blows, and the rock tears your palm open before the lock finally gives.',
              hi: 'इसके लिए न आपकी पकड़ है, न ताक़त। दर्जन भर वार लगते हैं, और ताला टूटने से पहले पत्थर आपकी हथेली चीर देता है।',
            },
            effects: { health: -9, energy: -14, injuries: ['cut'], time: 12, xp: 25, flags: ['gate_open'] },
            insight: {
              en: 'Know what shape you are in before you choose. The same job costs twice as much with a wounded hand or no strength left.',
              hi: 'चुनने से पहले अपनी हालत जानें। घायल हाथ या ख़त्म हो चुकी ताक़त के साथ वही काम दोगुना महँगा पड़ता है।',
            },
          },
        ],
      },
      {
        id: 'jump',
        label: { en: 'Vault over the gate', hi: 'गेट कूदकर पार करें' },
        detail: { en: 'The fastest way. You need a run-up and good legs.', hi: 'सबसे तेज़ तरीक़ा। दौड़ और ठीक पैर चाहिए।' },
        time: 3,
        favours: { minStamina: 55, notInjured: ['leg'] },
        outcomes: [
          {
            when: { minStamina: 55, notInjured: ['leg'] },
            quality: 'good',
            text: {
              en: 'Three strides, a hand on the post, and you are over with the spikes a finger\'s width below you. The trail climbs straight out of the water.',
              hi: 'तीन क़दम, खंभे पर एक हाथ, और आप पार हैं; सलाख़ें एक उँगली भर नीचे रह गईं। रास्ता सीधे पानी से ऊपर चढ़ता है।',
            },
            effects: { energy: -8, xp: 45, flags: ['gate_open'] },
            insight: {
              en: 'Speed is worth a lot when water is rising, as long as your body can do it. Being honest about that is part of the decision.',
              hi: 'पानी बढ़ रहा हो तो गति बहुत क़ीमती है, बशर्ते शरीर साथ दे। इस बारे में ईमानदार होना फ़ैसले का हिस्सा है।',
            },
          },
          {
            quality: 'bad',
            text: {
              en: 'Your legs give out on the run-up. You clear the spikes but land twisted, and something tears in your ankle. You limp on up the trail.',
              hi: 'दौड़ में ही पैर जवाब दे जाते हैं। सलाख़ें पार हो जाती हैं, पर आप टेढ़े गिरते हैं और टखने में कुछ फट जाता है। आप लँगड़ाते हुए ऊपर बढ़ते हैं।',
            },
            effects: { health: -14, energy: -10, injuries: ['leg'], time: 6, flags: ['gate_open'] },
            insight: {
              en: 'A jump you can\'t make is slower than a climb you can. Catch your breath first, or take the steady way.',
              hi: 'जो छलाँग आप नहीं लगा सकते, वह उस चढ़ाई से धीमी है जो कर सकते हैं। पहले साँस सँभालें या स्थिर रास्ता चुनें।',
            },
          },
        ],
      },
      {
        id: 'rope',
        label: { en: 'Use your rope to climb the retaining wall', hi: 'रस्सी से दीवार पर चढ़ें' },
        requires: { items: ['rope'] },
        time: 7,
        outcomes: [
          {
            quality: 'good',
            text: { en: 'You loop the rope over the gate post and climb over with little effort.', hi: 'आप रस्सी गेट के खंभे पर डालकर आसानी से पार चढ़ जाते हैं।' },
            effects: { energy: -4, xp: 40, flags: ['gate_open'] },
          },
        ],
      },
      {
        id: 'wait',
        label: { en: 'Wait here for help', hi: 'यहीं मदद का इंतज़ार करें' },
        detail: { en: 'Saves your strength. The water keeps rising.', hi: 'ताक़त बचेगी। पानी बढ़ता रहेगा।' },
        time: 45,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'Nobody comes. When the water reaches your knees you give up waiting and throw yourself at the lock, cold, stiff and far too late for comfort.',
              hi: 'कोई नहीं आता। जब पानी घुटनों तक पहुँचता है, आप इंतज़ार छोड़कर ताले पर टूट पड़ते हैं, ठंड से अकड़े हुए और बहुत देर से।',
            },
            effects: { health: -6, energy: -14, flags: ['gate_open'] },
            insight: {
              en: 'Waiting is right only where you are already safe and somebody knows you are there. Below rising water, it is neither.',
              hi: 'इंतज़ार तभी ठीक है जब आप पहले से सुरक्षित हों और किसी को पता हो कि आप वहाँ हैं। बढ़ते पानी के नीचे दोनों बातें ग़लत हैं।',
            },
          },
        ],
      },
      {
        id: 'wade',
        label: { en: 'Wade across the flooded street shortcut', hi: 'बाढ़ वाली सड़क के छोटे रास्ते से पानी में चलें' },
        time: 10,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'Knee-deep water hides an open drain. You go under, swallow filthy water and are dragged twenty metres before you catch a railing. You stagger back and force the gate after all.',
              hi: 'घुटनों तक के पानी में एक खुला नाला छिपा है। आप डूबते हैं, गंदा पानी निगलते हैं और रेलिंग पकड़ने से पहले बीस मीटर बह जाते हैं। लड़खड़ाते हुए लौटकर आख़िर गेट ही तोड़ते हैं।',
            },
            effects: { health: -22, energy: -12, injuries: ['lungs'], hazard: 6, flags: ['gate_open'] },
            insight: {
              en: 'Never walk through flood water: 15 cm of moving water can knock you over, and it hides open drains, debris and contamination.',
              hi: 'बाढ़ के पानी में कभी न चलें: 15 सेमी बहता पानी आपको गिरा सकता है, और उसमें खुले नाले, मलबा और गंदगी छिपी होती है।',
            },
          },
        ],
      },
    ],
  },
};

export default decisions;
