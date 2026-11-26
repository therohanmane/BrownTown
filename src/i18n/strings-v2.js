/**
 * INBrownTown 2.0 — interface copy added or changed for the multi-page site.
 *
 * CONTENT STATUS (owner instruction, 26 Nov 2026):
 *   - Marathi (mr) is the primary language and the source text.
 *   - Every Hindi (hi) and English (en) value in THIS FILE is a DRAFT for
 *     client review. Run `npm run content:review` to produce the review table
 *     (docs/CONTENT_REVIEW.md) and send it to the client.
 *   - Keys here override the same key in strings.js (marked "changed").
 *
 * Do not add claims (numbers, clients, results, qualifications) here — use
 * src/data/site.js, which has verification flags.
 */
export const STRINGS_V2 = {
  /* ---------- Navigation (changed: 2.0 has separate pages) ---------- */
  navHome: { mr: 'मुख्यपृष्ठ', hi: 'होम', en: 'Home' },
  navServices: { mr: 'सेवा', hi: 'सेवाएँ', en: 'Services' }, // changed
  navWork: { mr: 'आमचे काम', hi: 'हमारा काम', en: 'Our work' }, // changed
  navMedia: { mr: 'मीडिया व न्यूजरूम', hi: 'मीडिया व न्यूज़रूम', en: 'Media & newsroom' },
  navContact: { mr: 'संपर्क', hi: 'संपर्क', en: 'Contact' },
  navPrimaryLabel: { mr: 'मुख्य मेनू', hi: 'मुख्य मेनू', en: 'Main menu' },
  navMobileLabel: { mr: 'मोबाईल मेनू', hi: 'मोबाइल मेनू', en: 'Mobile menu' },
  homeLabel: { mr: 'मुख्यपृष्ठ', hi: 'होम', en: 'home page' },

  /* ---------- Page titles and descriptions (SEO) ---------- */
  meta_home_title: {
    mr: 'INBrownTown — महाराष्ट्रातील खऱ्या गोष्टी, ब्रँड्ससाठी खरी पोहोच',
    hi: 'INBrownTown — महाराष्ट्र की असली कहानियाँ, ब्रांड्स के लिए असली पहुँच',
    en: 'INBrownTown — Real stories from Maharashtra. Real reach for brands.'
  },
  meta_home_desc: {
    mr: 'पत्रकार आयेशा सय्यद यांचे महाराष्ट्र-केंद्रित कम्युनिटी मीडिया: मराठी, हिंदी व इंग्रजीतील ग्राउंड मुलाखती, समाजातील गोष्टी आणि स्थानिक व्यवसायांसाठी स्पष्टपणे नमूद केलेले प्रमोशन.',
    hi: 'पत्रकार आयेशा सय्यद का महाराष्ट्र-केंद्रित कम्युनिटी मीडिया: मराठी, हिंदी और अंग्रेज़ी में ग्राउंड इंटरव्यू, समुदाय की कहानियाँ और स्थानीय व्यवसायों के लिए साफ़ तौर पर चिह्नित प्रमोशन।',
    en: 'Maharashtra community media led by journalist Ayesha Sayyad: ground interviews and community stories in Marathi, Hindi and English, plus clearly labelled promotion for local businesses.'
  },
  meta_about_title: { mr: 'आमच्याविषयी — INBrownTown', hi: 'हमारे बारे में — INBrownTown', en: 'About — INBrownTown' },
  meta_about_desc: {
    mr: 'INBrownTown आणि संस्थापिका आयेशा सय्यद यांची ओळख, आमची कव्हरेज केंद्रे आणि काम करण्याची तत्त्वे.',
    hi: 'INBrownTown और संस्थापिका आयेशा सय्यद का परिचय, हमारे कवरेज केंद्र और काम करने के सिद्धांत।',
    en: 'Meet INBrownTown and founder Ayesha Sayyad: where we report from and the principles we work by.'
  },
  meta_services_title: { mr: 'सेवा — पत्रकारिता आणि व्यवसाय प्रमोशन | INBrownTown', hi: 'सेवाएँ — पत्रकारिता और व्यवसाय प्रमोशन | INBrownTown', en: 'Services — journalism and business promotion | INBrownTown' },
  meta_services_desc: {
    mr: 'स्वतंत्र पत्रकारिता आणि स्थानिक व्यवसायांसाठी डिजिटल प्रमोशन, जाहिरात क्रिएटिव्ह व मीडिया भागीदारी — प्रायोजित काम नेहमी स्पष्टपणे नमूद.',
    hi: 'स्वतंत्र पत्रकारिता और स्थानीय व्यवसायों के लिए डिजिटल प्रमोशन, विज्ञापन क्रिएटिव और मीडिया साझेदारी — प्रायोजित काम हमेशा साफ़ तौर पर चिह्नित।',
    en: 'Independent journalism, plus digital promotion, advertising creatives and media partnerships for local businesses — paid work is always labelled.'
  },
  meta_work_title: { mr: 'आमचे काम — INBrownTown', hi: 'हमारा काम — INBrownTown', en: 'Our work — INBrownTown' },
  meta_work_desc: {
    mr: 'INBrownTown चे निवडक प्रमोशनल काम आणि केस स्टडीज — केवळ क्लायंटच्या परवानगीने प्रकाशित.',
    hi: 'INBrownTown का चुनिंदा प्रमोशनल काम और केस स्टडी — केवल क्लाइंट की अनुमति से प्रकाशित।',
    en: 'Selected promotional work and case studies from INBrownTown — published only with client permission.'
  },
  meta_media_title: { mr: 'मीडिया व न्यूजरूम — INBrownTown', hi: 'मीडिया व न्यूज़रूम — INBrownTown', en: 'Media & newsroom — INBrownTown' },
  meta_media_desc: {
    mr: 'INBrownTown च्या YouTube चॅनेलवरील मुलाखती, ग्राउंड रिपोर्ट्स आणि समाजातील गोष्टी — विषयानुसार शोधा आणि पहा.',
    hi: 'INBrownTown के YouTube चैनल के इंटरव्यू, ग्राउंड रिपोर्ट और समुदाय की कहानियाँ — विषय के अनुसार खोजें और देखें।',
    en: 'Interviews, ground reports and community stories from the INBrownTown YouTube channel — browse by topic and watch.'
  },
  meta_contact_title: { mr: 'संपर्क व व्यावसायिक चौकशी — INBrownTown', hi: 'संपर्क व व्यावसायिक पूछताछ — INBrownTown', en: 'Contact and business enquiries — INBrownTown' },
  meta_contact_desc: {
    mr: 'प्रमोशन, क्रिएटिव्ह किंवा मीडिया भागीदारीसाठी INBrownTown टीमला चौकशी पाठवा.',
    hi: 'प्रमोशन, क्रिएटिव या मीडिया साझेदारी के लिए INBrownTown टीम को पूछताछ भेजें।',
    en: 'Send the INBrownTown team an enquiry about promotion, creative work or a media partnership.'
  },
  meta_privacy_title: { mr: 'गोपनीयता सूचना — INBrownTown', hi: 'गोपनीयता सूचना — INBrownTown', en: 'Privacy notice — INBrownTown' },
  meta_privacy_desc: {
    mr: 'INBrownTown वेबसाइट तुम्ही दिलेली माहिती कशी हाताळते.',
    hi: 'INBrownTown वेबसाइट आपकी दी गई जानकारी को कैसे संभालती है।',
    en: 'How the INBrownTown website handles the information you share with it.'
  },
  meta_404_title: { mr: 'पान सापडले नाही — INBrownTown', hi: 'पेज नहीं मिला — INBrownTown', en: 'Page not found — INBrownTown' },

  /* ---------- Home ---------- */
  homeIntroEyebrow: { mr: 'आम्ही कोण आहोत', hi: 'हम कौन हैं', en: 'Who we are' },
  ctaServices: { mr: 'सर्व सेवा पहा', hi: 'सभी सेवाएँ देखें', en: 'See all services' },
  ctaAllStories: { mr: 'सर्व गोष्टी पहा', hi: 'सभी कहानियाँ देखें', en: 'Browse all stories' },
  ctaAbout: { mr: 'आमच्याविषयी अधिक वाचा', hi: 'हमारे बारे में और पढ़ें', en: 'More about us' },
  ctaContact: { mr: 'चौकशी पाठवा', hi: 'पूछताछ भेजें', en: 'Send an enquiry' },
  heroPhotoCaption: { mr: 'स्टुडिओ मुलाखतीदरम्यान', hi: 'स्टूडियो इंटरव्यू के दौरान', en: 'On set for a studio interview' },

  /* ---------- About ---------- */
  aboutEyebrow: { mr: 'आमच्याविषयी', hi: 'हमारे बारे में', en: 'About us' },
  aboutTitle: { mr: 'महाराष्ट्राच्या गोष्टी, लोकांच्या आवाजात', hi: 'महाराष्ट्र की कहानियाँ, लोगों की आवाज़ में', en: "Maharashtra's stories, in its people's voices" },

  /* ---------- Media & newsroom ---------- */
  mediaEyebrow: { mr: 'मीडिया व न्यूजरूम', hi: 'मीडिया व न्यूज़रूम', en: 'Media & newsroom' },
  searchLabel: { mr: 'शीर्षकात शोधा', hi: 'शीर्षक में खोजें', en: 'Search titles' },
  noMatch: { mr: 'तुमच्या शोधाशी जुळणारी गोष्ट सापडली नाही.', hi: 'आपकी खोज से मेल खाती कोई कहानी नहीं मिली।', en: 'No story matches your search.' },
  sortPopular: { mr: 'लोकप्रिय आधी', hi: 'लोकप्रिय पहले', en: 'Most viewed first' },

  /* ---------- Contact ---------- */
  contactBaseLabel: { mr: 'आमचा तळ', hi: 'हमारा आधार', en: 'Based in' },
  contactEmailLabel: { mr: 'ईमेल', hi: 'ईमेल', en: 'Email' },
  contactPhoneLabel: { mr: 'फोन', hi: 'फ़ोन', en: 'Phone' },
  contactFollowLabel: { mr: 'आम्हाला इथे शोधा', hi: 'हमें यहाँ खोजें', en: 'Find us on' },

  /* ---------- Form (changed: enquiries are now stored on the server) ---------- */
  privacyNotice: {
    mr: 'तुम्ही दिलेली माहिती फक्त या चौकशीला उत्तर देण्यासाठी वापरली जाते. ती INBrownTown च्या सुरक्षित सर्व्हरवर साठवली जाते, फक्त अधिकृत टीम ती पाहू शकते, आणि ती विकली किंवा इतरांना दिली जात नाही.',
    hi: 'आपकी दी गई जानकारी केवल इस पूछताछ का जवाब देने के लिए उपयोग की जाती है। यह INBrownTown के सुरक्षित सर्वर पर रखी जाती है, केवल अधिकृत टीम इसे देख सकती है, और इसे बेचा या दूसरों को नहीं दिया जाता।',
    en: "We use what you share only to reply to this enquiry. It is stored on INBrownTown's secure server, only the authorised team can see it, and it is never sold or shared with other businesses."
  }, // changed
  partnerLead: {
    mr: 'प्रमोशन, क्रिएटिव्ह किंवा मीडिया भागीदारीसाठी तुमची माहिती पाठवा. ती सुरक्षितपणे साठवली जाते आणि INBrownTown टीम तुम्हाला उत्तर देते.',
    hi: 'प्रमोशन, क्रिएटिव या मीडिया साझेदारी के लिए अपनी जानकारी भेजें। यह सुरक्षित रूप से रखी जाती है और INBrownTown टीम आपको जवाब देती है।',
    en: 'Tell us about your promotion, creative or media-partnership idea. Your enquiry is stored securely and the INBrownTown team will reply.'
  }, // changed
  formNeedsJs: { mr: 'हा फॉर्म पाठवण्यासाठी ब्राउझरमध्ये JavaScript सुरू असणे आवश्यक आहे.', hi: 'यह फ़ॉर्म भेजने के लिए ब्राउज़र में JavaScript चालू होना ज़रूरी है।', en: 'Please turn on JavaScript in your browser to send this form.' },
  successRef: { mr: 'तुमचा संदर्भ क्रमांक: {ref}', hi: 'आपकी संदर्भ संख्या: {ref}', en: 'Your reference: {ref}' },
  sendFail_storage: {
    mr: 'तुमची चौकशी साठवता आली नाही. तुमची माहिती फॉर्ममध्ये तशीच आहे — कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
    hi: 'आपकी पूछताछ सहेजी नहीं जा सकी। आपकी जानकारी फ़ॉर्म में वैसी ही है — कृपया थोड़ी देर बाद फिर कोशिश करें।',
    en: 'We could not save your enquiry. Everything you typed is still in the form — please try again in a little while.'
  },
  footerContactBody: { mr: 'व्यावसायिक चौकशीसाठी संपर्क पानावरील फॉर्म वापरा.', hi: 'व्यावसायिक पूछताछ के लिए संपर्क पेज का फ़ॉर्म इस्तेमाल करें।', en: 'For business enquiries, please use the form on our contact page.' }, // changed

  /* ---------- 404 ---------- */
  notFoundTitle: { mr: 'हे पान सापडले नाही', hi: 'यह पेज नहीं मिला', en: 'Page not found' },
  notFoundBody: {
    mr: 'तुम्ही शोधत असलेले पान हलवले गेले असेल किंवा अस्तित्वात नसेल.',
    hi: 'आप जो पेज ढूँढ रहे हैं, वह हटाया गया हो सकता है या मौजूद नहीं है।',
    en: 'The page you were looking for may have moved or does not exist.'
  },
  notFoundHome: { mr: 'मुख्यपृष्ठावर जा', hi: 'होम पेज पर जाएँ', en: 'Go to the home page' },

  /* ---------- Root language chooser ---------- */
  chooseLanguage: { mr: 'भाषा निवडा', hi: 'भाषा चुनें', en: 'Choose a language' }
};
