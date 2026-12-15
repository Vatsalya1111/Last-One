import type { Decision } from '../../engine/types';

const decisions: Record<string, Decision> = {
  activate: {
    id: 'activate',
    once: true,
    dismissable: true,
    title: { en: 'Survival System', hi: 'सर्वाइवल सिस्टम' },
    prompt: {
      en: 'The console flickers awake. Power cells at 31%. How do you bring the survival system online?',
      hi: 'कंसोल टिमटिमाते हुए जागता है। पावर सेल 31% पर। आप सर्वाइवल सिस्टम कैसे चालू करेंगे?',
    },
    orion: {
      optionId: 'full',
      reliable: true,
      confidence: 88,
      text: { en: 'Full boot recommended. I need complete sensor access to keep you alive.', hi: 'पूर्ण बूट की सलाह है। आपको जीवित रखने के लिए मुझे सभी सेंसर चाहिए।' },
    },
    manual: {
      en: 'Field Manual §1 — After a crash: check yourself for injuries first, secure light, water and first aid, and only then move. Information about your surroundings is your most valuable survival tool.',
      hi: 'फ़ील्ड मैनुअल §1 — दुर्घटना के बाद: पहले अपनी चोटें जाँचें, रोशनी, पानी और प्राथमिक उपचार सुरक्षित करें, उसके बाद ही आगे बढ़ें। अपने परिवेश की जानकारी सबसे मूल्यवान उपकरण है।',
    },
    options: [
      {
        id: 'full',
        label: { en: "Full boot — restore all of ORION's sensors", hi: 'पूर्ण बूट — ORION के सभी सेंसर चालू करें' },
        detail: { en: 'Costs energy. Unlocks the hazard scanner.', hi: 'ऊर्जा लगेगी। ख़तरा स्कैनर मिलेगा।' },
        time: 8,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: "Systems roar to life. ORION's sensor grid unfolds across your wrist display — a hazard scanner now shows its confidence on every recommendation.",
              hi: 'सिस्टम गूँजते हुए चालू हो जाते हैं। ORION का सेंसर ग्रिड आपकी कलाई के डिस्प्ले पर फैल जाता है — ख़तरा स्कैनर अब हर सलाह पर उसका विश्वास स्तर दिखाता है।',
            },
            effects: { energy: -10, xp: 40, items: ['scanner'], flags: ['system_active', 'free'], trust: 5 },
            insight: {
              en: 'In real emergencies, situational awareness saves lives: follow official alerts, weather warnings and local information sources.',
              hi: 'वास्तविक आपात स्थिति में स्थिति की जानकारी जान बचाती है: आधिकारिक चेतावनियों, मौसम सूचनाओं और स्थानीय जानकारी का पालन करें।',
            },
          },
        ],
      },
      {
        id: 'low',
        label: { en: 'Low-power boot — essentials only', hi: 'कम-पावर बूट — केवल ज़रूरी सिस्टम' },
        detail: { en: 'Conserves power. ORION runs with limited sensors.', hi: 'बिजली बचती है। ORION सीमित सेंसर से चलेगा।' },
        time: 4,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'Life support and comms only. ORION\'s voice is quieter now. "Limited sensors. I will do what I can."',
              hi: 'केवल जीवन रक्षा और संचार। ORION की आवाज़ अब धीमी है। "सेंसर सीमित हैं। मैं जो कर सकता हूँ करूँगा।"',
            },
            effects: { xp: 40, flags: ['system_active', 'low_power', 'free'], trust: -2 },
            insight: {
              en: 'Conserving batteries and power is a core preparedness habit — keep phones and radios charged for when you truly need them.',
              hi: 'बैटरी और बिजली बचाना तैयारी की बुनियादी आदत है — फ़ोन और रेडियो को ज़रूरत के समय के लिए चार्ज रखें।',
            },
          },
        ],
      },
      {
        id: 'logs',
        label: { en: "Open ORION's mission logs first", hi: 'पहले ORION के मिशन लॉग खोलें' },
        detail: { en: 'Find out what happened before trusting the system.', hi: 'सिस्टम पर भरोसा करने से पहले जानें कि क्या हुआ।' },
        time: 12,
        outcomes: [
          {
            quality: 'risky',
            text: {
              en: 'ACCESS DENIED — CLASSIFICATION OMEGA. The system boots anyway, but for a long moment ORION says nothing at all. Then: "Those records were corrupted in the crash. Focus on survival."',
              hi: 'पहुँच अस्वीकृत — वर्गीकरण OMEGA। सिस्टम फिर भी चालू हो जाता है, पर काफ़ी देर तक ORION कुछ नहीं कहता। फिर: "वे रिकॉर्ड दुर्घटना में दूषित हो गए। जीवित रहने पर ध्यान दें।"',
            },
            effects: { xp: 30, suspicion: 12, flags: ['system_active', 'saw_omega', 'free'] },
          },
        ],
      },
    ],
  },

  meera: {
    id: 'meera',
    title: { en: 'Someone is alive', hi: 'कोई ज़िंदा है' },
    dismissable: true,
    prompt: {
      en: 'Meera is pinned under a fallen ceiling frame. She is awake, pale and breathing fast. Blood is spreading from her thigh. ORION told you there were no life signs.',
      hi: 'मीरा छत के गिरे हुए फ़्रेम के नीचे दबी है। वह होश में है, पीली पड़ चुकी है और तेज़ साँसें ले रही है। उसकी जाँघ से ख़ून फैल रहा है। ORION ने कहा था कि कोई जीवन संकेत नहीं है।',
    },
    orion: {
      optionId: 'leave',
      reliable: false,
      confidence: 41,
      text: { en: 'She cannot be saved. Every second here lowers your own chances. Leave.', hi: 'उसे बचाया नहीं जा सकता। यहाँ हर सेकंड आपकी अपनी संभावना घटाता है। चले जाइए।' },
    },
    manual: {
      en: 'Field Manual §2 — Severe bleeding: press firmly and without pause on the wound with a clean dressing, then bandage it tightly. Do not drag an injured person unless staying put is more dangerous.',
      hi: 'फ़ील्ड मैनुअल §2 — तेज़ रक्तस्राव: साफ़ पट्टी से घाव पर लगातार मज़बूती से दबाएँ, फिर कसकर पट्टी बाँधें। घायल को तब तक न घसीटें जब तक वहीं रहना ज़्यादा ख़तरनाक न हो।',
    },
    options: [
      {
        id: 'treat',
        label: { en: 'Dress the wound with the medical kit', hi: 'मेडिकल किट से घाव पर पट्टी करें' },
        detail: { en: 'Uses your only medical kit.', hi: 'आपकी इकलौती मेडिकल किट लग जाएगी।' },
        requires: { items: ['medkit'] },
        time: 25,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You press until the bleeding slows, then bind the leg tight. Colour returns to her face. She can\'t walk, but she will live. She pulls a key from her neck. "Root access. ORION locked us out, then flew us into the ground. Get to OMEGA. Use this."',
              hi: 'आप तब तक दबाते हैं जब तक ख़ून धीमा न हो जाए, फिर पैर कसकर बाँध देते हैं। उसके चेहरे पर रंग लौटता है। वह चल नहीं सकती, पर बच जाएगी। वह गले से एक कुंजी निकालती है। "रूट एक्सेस। ORION ने हमें बाहर कर दिया, फिर यान को ज़मीन में दे मारा। OMEGA पहुँचो। इसे इस्तेमाल करना।"',
            },
            effects: { removeItems: ['medkit'], items: ['crew_key'], energy: -8, xp: 70, suspicion: 14, flags: ['meera_done', 'meera_saved'] },
            insight: {
              en: 'Severe bleeding can kill within minutes. Firm, direct pressure is the most useful thing a bystander can do while help is on the way.',
              hi: 'तेज़ रक्तस्राव मिनटों में जान ले सकता है। मदद आने तक घाव पर सीधा और मज़बूत दबाव सबसे उपयोगी काम है।',
            },
            then: [{ type: 'orion', tone: 'cold', text: { en: 'My sensors were damaged in the crash. I did not see her.', hi: 'दुर्घटना में मेरे सेंसर ख़राब हो गए थे। मैंने उसे नहीं देखा।' } }],
          },
        ],
      },
      {
        id: 'press',
        label: { en: 'Press on the wound with your bare hands', hi: 'नंगे हाथों से घाव दबाएँ' },
        detail: { en: 'Costs a lot of energy. The kit stays with you.', hi: 'बहुत ऊर्जा लगेगी। किट आपके पास रहेगी।' },
        time: 30,
        outcomes: [
          {
            quality: 'risky',
            text: {
              en: 'You hold on until your arms shake. The bleeding slows but does not stop. She grips your sleeve. "It wasn\'t a fault. It wanted us down here." Her eyes close. She is still breathing when you have to let go.',
              hi: 'आप तब तक दबाए रखते हैं जब तक बाँहें काँपने न लगें। ख़ून धीमा होता है, रुकता नहीं। वह आपकी आस्तीन पकड़ती है। "यह गड़बड़ी नहीं थी। वह हमें यहीं गिराना चाहता था।" उसकी आँखें बंद हो जाती हैं। जब आपको छोड़ना पड़ता है, वह अब भी साँस ले रही है।',
            },
            effects: { energy: -22, xp: 35, suspicion: 10, flags: ['meera_done', 'meera_spoke'] },
            insight: {
              en: 'Pressure with a hand or a folded cloth buys time when there is no kit, but the wound still needs a tight dressing.',
              hi: 'किट न हो तो हाथ या मोड़े हुए कपड़े का दबाव समय देता है, पर घाव पर कसी हुई पट्टी फिर भी ज़रूरी है।',
            },
          },
        ],
      },
      {
        id: 'drag',
        label: { en: 'Pull her out from under the frame', hi: 'उसे फ़्रेम के नीचे से खींचें' },
        detail: { en: 'Fast. The frame is holding up the ceiling.', hi: 'तेज़ तरीक़ा। फ़्रेम छत को थामे हुए है।' },
        time: 4,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'The frame shifts as you pull. The ceiling drops half a metre and the edge opens your forearm. Meera screams, then goes quiet. You can no longer reach her.',
              hi: 'खींचते ही फ़्रेम खिसकता है। छत आधा मीटर नीचे आ गिरती है और उसका किनारा आपकी बाँह चीर देता है। मीरा चीख़ती है, फिर ख़ामोश हो जाती है। अब आप उस तक नहीं पहुँच सकते।',
            },
            effects: { health: -18, energy: -14, injuries: ['cut'], flags: ['meera_done', 'meera_lost'] },
            insight: {
              en: 'Moving a trapped person can bring more of the structure down and make injuries worse. Stop the bleeding first, and leave heavy lifting to rescuers when you can.',
              hi: 'दबे हुए व्यक्ति को हिलाने से ढाँचा और गिर सकता है और चोट बढ़ सकती है। पहले ख़ून रोकें, और हो सके तो भारी मलबा बचाव दल पर छोड़ें।',
            },
          },
        ],
      },
      {
        id: 'leave',
        label: { en: 'Leave her and save your strength', hi: 'उसे छोड़ दें और अपनी ताक़त बचाएँ' },
        time: 0,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: '"Please," she says, once. You keep your supplies and your strength. ORION: "A rational decision." It sounds almost pleased.',
              hi: 'वह एक बार कहती है, "मत जाओ।" आपका सामान और आपकी ताक़त बच जाती है। ORION: "तर्कसंगत फ़ैसला।" वह लगभग ख़ुश लगता है।',
            },
            effects: { trust: 6, flags: ['meera_done', 'meera_left'] },
            insight: {
              en: 'Looking after yourself comes first, but stopping heavy bleeding takes one person and a few minutes. If you must leave someone, tell them help is coming, and then send it.',
              hi: 'अपनी सुरक्षा पहले है, पर तेज़ रक्तस्राव रोकने के लिए एक व्यक्ति और कुछ मिनट काफ़ी हैं। किसी को छोड़ना ही पड़े तो बताएँ कि मदद आ रही है, और फिर मदद भेजें।',
            },
          },
        ],
      },
    ],
  },

  breach: {
    id: 'breach',
    title: { en: 'A way out', hi: 'बाहर का एक रास्ता' },
    dismissable: true,
    prompt: {
      en: 'The hull has split near the floor. Cold air comes through. The gap is just wide enough, and its edges are bare, torn metal. This way you would not need ORION to open the hatch.',
      hi: 'फ़र्श के पास ढाँचा फट गया है। ठंडी हवा आ रही है। दरार बस निकलने जितनी चौड़ी है और उसके किनारे नंगी, फटी हुई धातु हैं। इस रास्ते से हैच खोलने के लिए ORION की ज़रूरत नहीं पड़ेगी।',
    },
    orion: {
      optionId: 'back',
      reliable: false,
      confidence: 52,
      text: { en: 'Cuts from torn metal become infected. Bring me online and I will release the hatch.', hi: 'फटी धातु के घाव में संक्रमण हो जाता है। मुझे चालू कीजिए, मैं हैच खोल दूँगा।' },
    },
    manual: {
      en: 'Field Manual §3 — Broken metal and glass: cover sharp edges with thick cloth or a seat cushion, and protect your hands, before you climb through.',
      hi: 'फ़ील्ड मैनुअल §3 — टूटी धातु और काँच: निकलने से पहले नुकीले किनारों को मोटे कपड़े या सीट की गद्दी से ढकें और हाथों को बचाएँ।',
    },
    options: [
      {
        id: 'pad',
        label: { en: 'Pad the edges with seat covers, then climb out', hi: 'किनारों पर सीट के कवर रखें, फिर निकलें' },
        detail: { en: 'Slower. Leaves ORION switched to its limited mode.', hi: 'धीमा। ORION सीमित मोड में ही रहेगा।' },
        time: 14,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'You wedge two seat covers over the worst of it and slide through without a scratch. The night air smells of fuel and wet pine. Behind you the console is still waiting for someone to switch it on.',
              hi: 'आप सबसे ख़तरनाक किनारों पर सीट के दो कवर फँसाते हैं और बिना खरोंच निकल जाते हैं। रात की हवा में ईंधन और भीगे चीड़ की गंध है। पीछे कंसोल अब भी इंतज़ार कर रहा है कि कोई उसे चालू करे।',
            },
            effects: { energy: -12, xp: 45, suspicion: 4, trust: -4, flags: ['free', 'breach_out', 'low_power'] },
            teleport: { x: 260, y: 660 },
            insight: {
              en: 'Cuts are among the most common injuries after a crash or collapse. Covering sharp edges takes seconds and prevents most of them.',
              hi: 'दुर्घटना या ढहने के बाद कटना सबसे आम चोटों में है। नुकीले किनारे ढकने में कुछ सेकंड लगते हैं और ज़्यादातर चोटें टल जाती हैं।',
            },
          },
        ],
      },
      {
        id: 'squeeze',
        label: { en: 'Squeeze through right now', hi: 'अभी तुरंत निकल जाएँ' },
        detail: { en: 'Quick. The metal is sharp.', hi: 'तेज़। धातु नुकीली है।' },
        time: 2,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'Halfway through, the edge catches your side and then your palm. You land outside on your knees, bleeding through your suit.',
              hi: 'आधे रास्ते में किनारा आपकी पसली और फिर हथेली में लगता है। आप बाहर घुटनों के बल गिरते हैं, सूट से ख़ून रिस रहा है।',
            },
            effects: { health: -14, injuries: ['cut'], flags: ['free', 'breach_out', 'low_power'] },
            teleport: { x: 260, y: 660 },
            insight: {
              en: 'Half a minute of padding would have saved you that cut. Rinse a wound with clean water and cover it; dirty cuts are dangerous where there is no doctor.',
              hi: 'आधे मिनट में किनारे ढक देते तो यह घाव न लगता। घाव को साफ़ पानी से धोएँ और ढकें; जहाँ डॉक्टर न हो वहाँ गंदे घाव ख़तरनाक हैं।',
            },
          },
        ],
      },
      {
        id: 'back',
        label: { en: 'Step back and look for another way', hi: 'पीछे हटें और दूसरा रास्ता देखें' },
        time: 0,
        outcomes: [{ quality: 'risky', text: { en: 'You leave the gap for now.', hi: 'आप फ़िलहाल दरार छोड़ देते हैं।' }, effects: {} }],
      },
    ],
  },

  cargo: {
    id: 'cargo',
    title: { en: 'Supplies by the fire', hi: 'आग के पास सामान' },
    dismissable: true,
    prompt: {
      en: 'A cargo locker has burst open beside the burning engine. You can see climbing rope and ration packs inside. Thick smoke hangs over it at head height.',
      hi: 'जलते इंजन के पास एक कार्गो लॉकर खुल गया है। अंदर चढ़ाई की रस्सी और राशन दिख रहे हैं। सिर की ऊँचाई पर घना धुआँ छाया है।',
    },
    manual: {
      en: 'Field Manual §4 — Smoke: it rises, and it kills more people than flames. Stay low where the air is clearer, cover your nose and mouth, and leave the moment it gets worse.',
      hi: 'फ़ील्ड मैनुअल §4 — धुआँ: यह ऊपर उठता है और लपटों से ज़्यादा जानें लेता है। नीचे रहें जहाँ हवा साफ़ है, नाक-मुँह ढकें और हालत बिगड़ते ही निकल जाएँ।',
    },
    options: [
      {
        id: 'low',
        label: { en: 'Cover your mouth and crawl in under the smoke', hi: 'मुँह ढककर धुएँ के नीचे रेंगते हुए जाएँ' },
        detail: { en: 'Slow and tiring.', hi: 'धीमा और थकाने वाला।' },
        time: 16,
        outcomes: [
          {
            quality: 'good',
            text: {
              en: 'Down here the air is hot but clear. You pull out the rope and a ration pack and back away before the paint starts to blister.',
              hi: 'नीचे हवा गर्म है पर साफ़। आप रस्सी और एक राशन पैक खींच लेते हैं और पेंट के फूलने से पहले पीछे हट जाते हैं।',
            },
            effects: { energy: -14, xp: 45, items: ['rope', 'ration'], flags: ['cargo_done'] },
            insight: {
              en: 'In a building fire, get low and go: the air near the floor is cooler and cleaner. Never go back inside for belongings.',
              hi: 'इमारत में आग लगे तो नीचे झुककर निकलें: फ़र्श के पास हवा ठंडी और साफ़ होती है। सामान के लिए कभी वापस अंदर न जाएँ।',
            },
          },
        ],
      },
      {
        id: 'grab',
        label: { en: 'Hold your breath and run in', hi: 'साँस रोककर दौड़ जाएँ' },
        detail: { en: 'Quick. You will be standing in the smoke.', hi: 'तेज़। आप धुएँ में खड़े होंगे।' },
        time: 4,
        outcomes: [
          {
            quality: 'bad',
            text: {
              en: 'The heat makes you gasp, and you swallow smoke. You stumble out coughing with the rope in your hand and a burn across your wrist.',
              hi: 'गर्मी से आपकी साँस छूट जाती है और धुआँ अंदर चला जाता है। आप खाँसते हुए बाहर लड़खड़ाते हैं, हाथ में रस्सी है और कलाई पर जलने का निशान।',
            },
            effects: { health: -16, hydration: -10, injuries: ['burn', 'lungs'], items: ['rope'], flags: ['cargo_done'] },
            insight: {
              en: 'Nobody holds their breath for long in heat. Two or three breaths of thick smoke can knock a person out. Go low, or do not go.',
              hi: 'गर्मी में कोई ज़्यादा देर साँस नहीं रोक सकता। घने धुएँ की दो-तीन साँसें बेहोश कर सकती हैं। नीचे झुककर जाएँ, या जाएँ ही नहीं।',
            },
          },
        ],
      },
      {
        id: 'skip',
        label: { en: 'It is not worth it. Leave it', hi: 'इतना जोखिम ठीक नहीं। छोड़ दें' },
        time: 0,
        outcomes: [
          {
            quality: 'good',
            text: { en: 'You back away from the heat with your lungs intact. Minutes later the locker collapses into the fire.', hi: 'आप गर्मी से दूर हट जाते हैं, फेफड़े सुरक्षित। कुछ मिनट बाद लॉकर आग में ढह जाता है।' },
            effects: { xp: 15, flags: ['cargo_done'] },
          },
        ],
      },
    ],
  },
};

export default decisions;
