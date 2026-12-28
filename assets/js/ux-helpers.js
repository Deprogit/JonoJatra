/**
 * Phase 2–4 Commuter UX Helpers:
 * - Banglish / phonetic stop matching
 * - Bengali voice trip parser
 * - Honest MRT Pass / Student fare estimator
 * - Bengali TTS read-aloud helper
 * - Offline Canvas PNG Route Card generator
 */

import { toBengaliDigits as bn } from './data-engine.js';

const BENGALI_NUM_WORDS = [
  ['এগারো', '11'], ['এগার', '11'],
  ['বারো', '12'], ['বার', '12'],
  ['দশ', '10'], ['নয়', '9'], ['আট', '8'], ['সাত', '7'],
  ['ছয়', '6'], ['পাঁচ', '5'], ['চার', '4'], ['তিন', '3'],
  ['দুই', '2'], ['এক', '1']
];

export const STOP_ALIASES = {
  'ফার্মগেট': ['farmget', 'famgate', 'farm gate', 'ফার্মগেইট'],
  'শাহবাগ': ['shahbagh', 'shabag', 'sabag', 'শাহবাগ মোড়'],
  'ঢাকা বিশ্ববিদ্যালয়': ['du', 'tsc', 'dhaka university', 'টিএসসি', 'ঢাবি'],
  'মতিঝিল': ['motijhil', 'motizil', 'shapla', 'শাপলা চত্বর'],
  'বাংলাদেশ সচিবালয়': ['secretariat', 'sochibaloy', 'press club', 'প্রেস ক্লাব'],
  'কারওয়ান বাজার': ['karwanbazar', 'kawran bazar', 'kawran', 'কাওরান বাজার'],
  'বিজয় সরণি': ['bijoy sarani', 'bijoyshoroni', 'bijoy', 'বিজয় সরণী'],
  'আগারগাঁও': ['agargaon', 'agargao', 'idb', 'আইডিবি'],
  'শেওড়াপাড়া': ['shewrapara', 'sewrapara', 'shaorapara'],
  'কাজীপাড়া': ['kazipara', 'kajipara'],
  'মিরপুর ১০': ['mirpur10', 'mirpur 10', 'm10', 'মিরপুর দশ'],
  'মিরপুর ১১': ['mirpur11', 'mirpur 11', 'm11', 'মিরপুর এগারো'],
  'মিরপুর ১': ['mirpur1', 'mirpur 1', 'm1', 'মিরপুর এক'],
  'মিরপুর ২': ['mirpur2', 'mirpur 2', 'm2', 'মিরপুর দুই'],
  'পল্লবী': ['pallabi', 'pollobi', 'mirpur 12', 'মিরপুর ১২'],
  'উত্তরা উত্তর': ['uttara north', 'uttora', 'diabari', 'দিয়াবাড়ি'],
  'উত্তরা সেন্টার': ['uttara center', 'uttora center'],
  'উত্তরা দক্ষিণ': ['uttara south', 'uttora south'],
  'নতুন বাজার': ['notunbazar', 'natun bazar', 'notun bazar', 'নতুনবাজার'],
  'যমুনা ফিউচার পার্ক': ['jfp', 'jamuna', 'jamuna future park', 'বসুন্ধরা গেট', 'bashundhara'],
  'কুড়িল বিশ্বরোড': ['kuril', 'bishwa road', 'biswaroad', 'কুড়িল'],
  'মহাখালী': ['mohakhali', 'mahakhali', 'মহাখালি'],
  'গাবতলী': ['gabtoli', 'gabtali', 'গাবতলি'],
  'সায়েন্স ল্যাব': ['science lab', 'sciencelab', 'সায়েন্সল্যাব', 'ধানমন্ডি', 'dhanmondi'],
  'নিউ মার্কেট': ['newmarket', 'new market', 'নীলক্ষেত', 'nilkhet'],
  'আজিমপুর': ['azimpur', 'ajimpur'],
  'গুলিস্তান': ['gulistan', 'gulisthan', 'zero point', 'জিরো পয়েন্ট'],
  'যাত্রাবাড়ী': ['jatrabari', 'zatrabari', 'যাত্রাবাড়ি'],
  'সায়েদাবাদ': ['sayedabad', 'saidabad', 'সায়দাবাদ'],
  'কমলাপুর': ['kamalapur', 'komlapur', 'railway station'],
  'সদরঘাট': ['sadarghat', 'shodorghat', 'launch terminal'],
  'বনানী': ['banani', 'bonani'],
  'বাড্ডা': ['badda', 'link road', 'লিংক রোড'],
  'ইসিবি চত্বর': ['ecb', 'ecb chattar', 'ইসিবি'],
  // Greater Dhaka, Gazipur, Savar, Narayanganj, Keraniganj & Purbachal aliases
  'আব্দুল্লাহপুর': ['abdullahpur', 'abdulapur', 'uttara last', 'আবদুল্লাহপুর'],
  'জসীমউদ্দীন মোড়, উত্তরা': ['jasimuddin', 'joshimuddin', 'jasim uddin', 'জসীমউদ্দিন'],
  'কামারপাড়া / উত্তরা সেক্টর ১০': ['kamarpara', 'sector 10', 'uttara 10', 'কামারপাড়া'],
  'দিয়াবাড়ী / উত্তরা সেক্টর ১৫': ['diabari', 'sector 15', 'uttara 15', 'দিয়াবাড়ি'],
  'দক্ষিণখান / আশকোনা': ['dakshinkhan', 'dokkhinkhan', 'ashkona', 'আশকোনা', 'দক্ষিণখান'],
  'টেকনিক্যাল মোড়': ['technical', 'bangla college', 'টেকনিক্যাল', 'বাংলা কলেজ'],
  'কালশী মোড়': ['kalshi', 'kalshi flyover', 'কালশী'],
  'পান্থপথ / স্কয়ার হাসপাতাল': ['panthapath', 'square hospital', 'bashundhara city', 'পান্থপথ', 'স্কয়ার'],
  'তেজগাঁও সাতরাস্তা': ['satrasta', 'tejgaon', 'সাতরাস্তা', 'তেজগাঁও'],
  'হাতিরঝিল / পুলিশ প্লাজা': ['hatirjheel', 'police plaza', 'হাতিরঝিল', 'পুলিশ প্লাজা'],
  'বসুন্ধরা আবাসিক গেট / এভারকেয়ার': ['evercare', 'apollo', 'bashundhara ra', 'এভারকেয়ার', 'অ্যাপোলো'],
  'আফতাবনগর': ['aftabnagar', 'east west university', 'ewu', 'আফতাবনগর'],
  'বাবুবাজার / মিটফোর্ড': ['babubazar', 'mitford', 'মিটফোর্ড', 'বাবুবাজার'],
  'ভিক্টোরিয়া পার্ক / রায় সাহেব বাজার': ['victoria park', 'ray shaheb bazar', 'jnu', 'jagannath university', 'ভিক্টোরিয়া পার্ক', 'জগন্নাথ বিশ্ববিদ্যালয়'],
  'টঙ্গী বাজার': ['tongi bazar', 'tongi bridge', 'টঙ্গী'],
  'টঙ্গী স্টেশন রোড': ['tongi station', 'station road tongi', 'টঙ্গী স্টেশন'],
  'চেরাগ আলী, টঙ্গী': ['cherag ali', 'cheragali', 'চেরাগআলী'],
  'বোর্ড বাজার': ['board bazar', 'boardbazar', 'iut', 'বোর্ডবাজার'],
  'জাতীয় বিশ্ববিদ্যালয় / সাইনবোর্ড': ['national university', 'nu gazipur', 'জাতীয় বিশ্ববিদ্যালয়'],
  'ভোগড়া বাইপাস': ['bhogra', 'bhogra bypass', 'ভোগড়া'],
  'গাজীপুর চৌরাস্তা / চান্দনা': ['gazipur', 'gazipur chowrasta', 'chandana', 'chowrasta', 'গাজীপুর', 'চৌরাস্তা', 'চান্দনা'],
  'জয়দেবপুর / গাজীপুর সদর': ['joydebpur', 'joydevpur', 'gazipur sadar', 'জয়দেবপুর'],
  'ডুয়েট / শিমুলতলী, গাজীপুর': ['duet', 'shimultoli', 'ডুয়েট', 'শিমুলতলী'],
  'কোনাবাড়ী, গাজীপুর': ['konabari', 'কোনাবাড়ি', 'কোনাবাড়ী'],
  'মীরের বাজার / পূবাইল': ['pubail', 'mirerbazar', 'পূবাইল', 'মীরের বাজার'],
  'আমিনবাজার': ['aminbazar', 'amin bazar', 'আমিন বাজার'],
  'হেমায়েতপুর': ['hemayetpur', 'hemaetpur', 'হেমায়েতপুর'],
  'সাভার বাজার': ['savar', 'savar bazar', 'সাভার'],
  'রেডিও কলোনি / সিআরপি': ['crp', 'radio colony', 'সিআরপি', 'রেডিও কলোনি'],
  'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়': ['ju', 'jahangirnagar', 'জাবি', 'জাহাঙ্গীরনগর'],
  'নবীনগর / জাতীয় স্মৃতিসৌধ': ['nabinagar', 'smritishoudho', 'national memorial', 'নবীনগর', 'স্মৃতিসৌধ'],
  'ধামরাই বাজার / ইসলামপুর': ['dhamrai', 'ধামরাই'],
  'বাইপাইল': ['baipail', 'bypail', 'বাইপাইল'],
  'ডিইপিজেড / সাভার ইপিজেড': ['depz', 'epz', 'savar epz', 'ডিইপিজেড', 'ইপিজেড'],
  'আশুলিয়া বাজার': ['ashulia', 'আশুলিয়া'],
  'জিরাবো': ['zirabo', 'jirabo', 'জিরাবো'],
  'সাইনবোর্ড, নারায়ণগঞ্জ': ['signboard', 'signboard narayanganj', 'সাইনবোর্ড'],
  'চিটাগাং রোড / শিমরাইল': ['chittagong road', 'ctg road', 'shimrail', 'চিটাগাং রোড', 'শিমরাইল'],
  'কাঁচপুর': ['kanchpur', 'kachpur', 'কাঁচপুর'],
  'ফতুল্লা': ['fatullah', 'fotulla', 'ফতুল্লা'],
  'চাষাঢ়া, নারায়ণগঞ্জ': ['chashara', 'narayanganj', 'চাষাঢ়া', 'চাষাড়া', 'নারায়ণগঞ্জ'],
  'নারায়ণগঞ্জ টার্মিনাল / ২ নং রেলগেট': ['narayanganj terminal', 'kalir bazar', 'নারায়ণগঞ্জ ঘাট'],
  'ডেমরা স্টাফ কোয়ার্টার': ['demra', 'staff quarter', 'ডেমরা'],
  'পূর্বাচল ৩০০ ফিট / নীলা মার্কেট': ['purbachal', '300 feet', '300ft', 'neela market', 'পূর্বাচল', '৩০০ ফিট', 'নীলা মার্কেট'],
  'কাঞ্চন ব্রিজ / পূর্বাচল': ['kanchan', 'kanchan bridge', 'কাঞ্চন'],
  'জিঞ্জিরা, কেরানীগঞ্জ': ['jinjira', 'keraniganj', 'জিঞ্জিরা', 'কেরানীগঞ্জ'],
  'হাসনাবাদ, দক্ষিণ কেরানীগঞ্জ': ['hasnabad', 'south keraniganj', 'হাসনাবাদ'],
  'নবাবগঞ্জ বাজার, ঢাকা': ['nawabganj', 'নবাবগঞ্জ'],
  'দোহার / জয়পাড়া': ['dohar', 'joypara', 'দোহার', 'জয়পাড়া'],
  // Rajshahi popular nicknames & Banglish aliases
  'বরেন্দ্র বিশ্ববিদ্যালয় (স্থায়ী ক্যাম্পাস)': ['vu', 'varendra', 'varendra university', 'borendro', 'বরেন্দ্র', 'বরেন্দ্র ভার্সিটি', 'খড়খড়ি ক্যাম্পাস'],
  'খড়খড়ি বাইপাস / খড়খড়ি বাজার': ['khorkhori', 'kharkhari', 'khor khori', 'khorkhori bypass', 'bypass', 'খড়খড়ি', 'খরখরি', 'বাইপাস'],
  'বেলপুকুর বাইপাস চত্বর': ['belpukur', 'belpukuria', 'belpukur bypass', 'বেলপুকুর'],
  'সাহেব বাজার / জিরো পয়েন্ট': ['saheb bazar', 'shaheb bazar', 'zero point', 'zeropoint', 'bata more', 'বাটা মোড়', 'জিরো পয়েন্ট'],
  'রেলগেট / কামারুজ্জামান চত্বর': ['railgate', 'rail gate', 'kamruzzaman', 'kamaruzzaman', 'রেলগেট', 'কামারুজ্জামান'],
  'কাজলা / রুয়েট গেট': ['ruet', 'kazla', 'kajla', 'রুয়েট', 'কাজলা'],
  'রাজশাহী বিশ্ববিদ্যালয়': ['ru', 'rabi', 'rajshahi university', 'রাবি', 'বিশ্ববিদ্যালয়'],
  'রাজশাহী মেডিকেল (রামেক)': ['rmc', 'rmch', 'medical', 'রামেক', 'মেডিকেল'],
  'ইসলামী ব্যাংক মেডিকেল (আইবিএমসি)': ['ibmc', 'islami bank medical', 'ইসলামী ব্যাংক মেডিকেল'],
  'বারিন্দ মেডিকেল কলেজ (চন্দ্রিমা)': ['bmc', 'barind', 'barind medical', 'chandrima', 'চন্দ্রিমা', 'বারিন্দ'],
  'রাজশাহী পলিটেকনিক (সপুরা)': ['rpi', 'polytechnic', 'পলিটেকনিক'],
  'ভদ্রা মোড়': ['vodra', 'bhadra', 'ভদ্রা'],
  'আমচত্বর': ['amchattar', 'aam chottor', 'am chottor', 'আমচত্তর', 'আমচত্বর'],
  'কেন্দ্রীয় উদ্যান ও চিড়িয়াখানা': ['tbadh', 't-badh', 't badh', 'zoo', 'central park', 'টি বাঁধ', 'চিড়িয়াখানা'],
  'ঘোড়ামারা / রাণীবাজার': ['ghoramara', 'ranibazar', 'rani bazar', 'bata more', 'বাটা মোড়', 'রাণীবাজার', 'ঘোড়ামারা'],
  // Chattogram popular nicknames & Banglish aliases
  'জিইসি মোড়': ['gec', 'gec circle', 'gec more', 'জিইসি'],
  '২ নম্বর গেট': ['2 no gate', '2no gate', 'duinumber gate', 'দুই নম্বর গেট'],
  'বহদ্দারহাট': ['bahaddarhat', 'bohoddarhat', 'বহদ্দারহাট'],
  'মুরাদপুর': ['muradpur', 'moradpur', 'মুরাদপুর'],
  'চট্টগ্রাম মেডিকেল কলেজ (চমেক)': ['cmc', 'cmch', 'chittagong medical', 'চমেক', 'মেডিকেল'],
  'চট্টগ্রাম রেলস্টেশন (বটতলী)': ['bottoli', 'batali', 'chittagong station', 'rail station', 'বটতলী', 'রেলস্টেশন'],
  'নতুন ব্রিজ / শাহ আমানত সেতু': ['notun bridge', 'natun bridge', 'shah amanat bridge', 'karnaphuli bridge', 'নতুন ব্রিজ', 'শাহ আমানত'],
  'অলংকার মোড়': ['alankar', 'olonkar', 'অলংকার'],
  'এ কে খান': ['ak khan', 'akkhan', 'একে খান'],
  'হালিশহর': ['halishahar', 'halishohor', 'হালিশহর'],
  'বড়পোল মোড়': ['boropole', 'baropole', 'বড়পোল'],
  'সিইপিজেড': ['cepz', 'epz', 'ইপিজেড', 'সিইপিজেড'],
  'পতেঙ্গা সমুদ্র সৈকত': ['patenga', 'potenga', 'sea beach', 'পতেঙ্গা', 'বিচ'],
  'শাহ আমানত আন্তর্জাতিক বিমানবন্দর': ['ctg airport', 'patenga airport', 'shah amanat airport', 'বিমানবন্দর'],
  'কর্ণফুলী টানেল (পতেঙ্গা প্রান্ত)': ['tunnel', 'karnaphuli tunnel', 'bangabandhu tunnel', 'টানেল', 'কর্ণফুলী টানেল'],
  'চট্টগ্রাম বিশ্ববিদ্যালয় (চবি)': ['cu', 'chittagong university', 'chobi', 'চবি'],
  'চুয়েট / পাহাড়তলী (রাউজান)': ['cuet', 'চুয়েট'],
  'কুমিরা / আইআইইউসি (সীতাকুণ্ড)': ['iiuc', 'kumira', 'আইআইইউসি', 'কুমিরা'],
  'সীতাকুণ্ড বাজার (উপজেলা)': ['sitakunda', 'sitakundo', 'সীতাকুণ্ড'],
  'ভাটিয়ারী (সীতাকুণ্ড)': ['bhatiari', 'vatiari', 'ভাটিয়ারী'],
  'হাটহাজারী বাস স্ট্যান্ড (উপজেলা)': ['hathazari', 'hathajari', 'হাটহাজারী'],
  'রাউজান সদর (উপজেলা)': ['raozan', 'raojan', 'রাউজান'],
  'বোয়ালখালী (উপজেলা)': ['boalkhali', 'বোয়ালখালী'],
  'পটিয়া চৌমুহনী (উপজেলা)': ['patiya', 'potiya', 'পটিয়া'],
  'আনোয়ারা / চাতরী চৌমুহনী (উপজেলা)': ['anwara', 'anoara', 'parki', 'আনোয়ারা']
};

export function normalizeQuery(text) {
  let s = String(text || '').normalize().toLowerCase();
  s = s.replace(/[০-৯]/g, (x) => String('০১২৩৪৫৬৭৮৯'.indexOf(x)));
  for (const [word, digit] of BENGALI_NUM_WORDS) {
    s = s.replaceAll(word, digit);
  }
  return s.replace(/[\s\-.,।_]/g, '');
}

export function matchStopQuery(stop, rawQuery) {
  const q = normalizeQuery(rawQuery);
  if (!q) return 1;
  const bnNorm = normalizeQuery(stop.bn);
  const enNorm = normalizeQuery(stop.en);
  if (bnNorm === q || enNorm === q) return 4;
  if (bnNorm.startsWith(q) || enNorm.startsWith(q)) return 3;
  if (bnNorm.includes(q) || enNorm.includes(q)) return 2;

  const aliases = STOP_ALIASES[stop.bn] || [];
  for (const alias of aliases) {
    const aNorm = normalizeQuery(alias);
    if (aNorm === q) return 4;
    if (aNorm.startsWith(q) || aNorm.includes(q) || (q.length >= 3 && q.includes(aNorm))) return 2;
  }
  return 0;
}

/**
 * Parse natural spoken Bengali/English trip phrase into { from, to } or { single }.
 * Examples:
 * - "মিরপুর দশ থেকে শাহবাগ" -> { from: "মিরপুর দশ", to: "শাহবাগ" }
 * - "Mirpur 10 to Farmgate" -> { from: "Mirpur 10", to: "Farmgate" }
 * - "ফার্মগেট যাব" -> { single: "ফার্মগেট" }
 */
export function parseVoiceTripQuery(transcript) {
  const clean = String(transcript || '')
    .replace(/[।?!,]+/g, ' ')
    .trim()
    .replace(/\s+(?:যাবো|যাব|যেতে চাই|যেতে হবে|রুট|দেখাও)$/u, '')
    .trim();

  if (!clean) return { single: '' };

  const bnSplit = clean.split(/\s+(?:থেকে|হতে)\s+/u);
  if (bnSplit.length >= 2 && bnSplit[0].trim() && bnSplit[1].trim()) {
    return { from: bnSplit[0].trim(), to: bnSplit.slice(1).join(' ').trim() };
  }

  const enSplit = clean.split(/\s+to\s+/i);
  if (enSplit.length >= 2 && enSplit[0].trim() && enSplit[1].trim()) {
    return {
      from: enSplit[0].replace(/^from\s+/i, '').trim(),
      to: enSplit.slice(1).join(' ').trim()
    };
  }

  return { single: clean };
}

/**
 * Compute honest fare breakdown (Single vs MRT/Rapid Pass 10% discount + student bus note).
 */
export function estimateFareDetails(trip) {
  const legs = trip?.legs || [];
  let busFare = 0;
  let metroFare = 0;
  let otherFare = 0;
  for (const leg of legs) {
    if (leg.mode === 'bus') busFare += leg.fare || 0;
    else if (leg.mode === 'metro') metroFare += leg.fare || 0;
    else if (leg.mode !== 'walk') otherFare += leg.fare || 0;
  }
  const metroPassFare = metroFare ? Math.round(metroFare * 0.9) : 0;
  const totalSingle = busFare + metroFare + otherFare;
  const totalWithPass = busFare + metroPassFare + otherFare;
  const passSavings = metroFare - metroPassFare;
  const studentBusEstimate = busFare ? Math.max(10, Math.round(busFare * 0.5)) : 0;

  return {
    busFare,
    metroFare,
    otherFare,
    metroPassFare,
    totalSingle,
    totalWithPass,
    passSavings,
    studentBusEstimate,
    hasMetro: metroFare > 0,
    hasBus: busFare > 0
  };
}

/**
 * Progressive Bengali speech synthesis for active step read-aloud.
 */
export function supportsSpeechOutput() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking() {
  if (supportsSpeechOutput()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

export function speakBengali(text) {
  if (!supportsSpeechOutput() || !text) return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'bn-BD';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

/**
 * Generate an offline, WhatsApp-ready PNG Route Card using HTML5 Canvas (zero dependencies).
 */
export async function renderRouteCardBlob(trip, fromLabel, toLabel) {
  const legs = trip?.legs || [];
  const width = 800;
  const rowHeight = 84;
  const height = 270 + legs.length * rowHeight + 70;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // Header band
  ctx.fillStyle = '#00796e';
  ctx.fillRect(0, 0, width, 118);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px Transit, "Nirmala UI", sans-serif';
  ctx.fillText('জনযাত্রা · যাত্রা কার্ড', 36, 52);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 22px Transit, "Nirmala UI", sans-serif';
  ctx.fillText(`${fromLabel}  →  ${toLabel}`, 36, 92);

  // Summary pill box
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(32, 140, width - 64, 92, 16);
  ctx.fill();
  ctx.stroke();

  const fares = estimateFareDetails(trip);
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 28px Transit, "Nirmala UI", sans-serif';
  const price=t=>'৳'+bn(t.fare)+(t.high>t.fare?'–'+bn(t.high):'');
  ctx.fillText(`আনুমানিক ${price(trip)}  ·  ${bn(trip.minutes)} মিনিট`, 56, 184);

  ctx.fillStyle = '#475569';
  ctx.font = '500 18px Transit, "Nirmala UI", sans-serif';
  const subParts = [trip.changes ? `${bn(trip.changes)} বার গাড়ি বদল` : 'সরাসরি যাত্রা'];
  if (fares.hasMetro) subParts.push(`MRT/Rapid Pass-এ প্রায় ৳${bn(fares.totalWithPass)}`);
  ctx.fillText(subParts.join('  ·  '), 56, 214);

  // Steps list
  let y = 260;
  legs.forEach((leg, idx) => {
    const a = leg.stops[0]?.bn || '';
    const b = leg.stops.at(-1)?.bn || '';
    const color = leg.mode === 'metro' ? '#007e74' : leg.mode === 'bus' ? '#2563eb' : '#64748b';
    const modeTitle = leg.mode === 'walk' ? 'হাঁটুন' : (leg.mode==='bus'?'বাস · ':'')+leg.name;
    const detail = leg.mode === 'walk'
      ? `প্রায় ${bn(Math.round(leg.km * 1000))} মিটার · ${bn(leg.minutes)} মিনিট`
      : `আনুমানিক ${price(leg)} · ${bn(leg.minutes)} মিনিট (${leg.stops[1]?.bn || ''} অভিমুখে)`;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(32, y, width - 64, 72, 12);
    ctx.fill();
    ctx.stroke();

    // Accent bar
    ctx.fillStyle = color;
    ctx.fillRect(32, y + 8, 7, 56);

    // Step number badge
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(68, y + 36, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 17px Transit, "Nirmala UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(bn(idx + 1), 68, y + 42);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 20px Transit, "Nirmala UI", sans-serif';
    ctx.fillText(`${modeTitle}: ${a} → ${b}`, 100, y + 32);

    ctx.fillStyle = '#475569';
    ctx.font = '500 16px Transit, "Nirmala UI", sans-serif';
    ctx.fillText(detail, 100, y + 57);

    y += rowHeight;
  });

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '500 15px Transit, "Nirmala UI", sans-serif';
  ctx.fillText('ভাড়া ও সময় আনুমানিক · ওঠার আগে বাসের নাম, দিক ও ভাড়া নিশ্চিত করুন · জনযাত্রা (অফলাইন PWA)', 36, height - 26);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
