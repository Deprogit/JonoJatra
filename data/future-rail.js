// Dhaka Metro Rail (DMTCL) under-construction & planned MRT lines
// and DTCA-BUET proposed Dhaka Monorail priority corridors (December 2026).
// Coordinates are approximate corridor landmarks for visualization only; none of these stations are operational yet.

export const FUTURE_STATUS_META = {
  'under-construction': { labelBn: 'নির্মাণাধীন', labelEn: 'Under Construction', tone: 'construction' },
  planned: { labelBn: 'পরিকল্পনাধীন / অনুমোদিত', labelEn: 'Planned / Approved', tone: 'planned' },
  'proposed-monorail': { labelBn: 'প্রস্তাবিত মনোরেল (১ম ধাপ)', labelEn: 'Proposed Monorail (Phase 1)', tone: 'monorail' }
};

export const FUTURE_RAIL_LINES = [
  {
    id: 'mrt6-ext',
    kind: 'mrt',
    status: 'under-construction',
    color: '#009688',
    nameBn: 'এমআরটি লাইন ৬ সম্প্রসারণ (মতিঝিল → কমলাপুর)',
    nameEn: 'MRT Line 6 Extension (Motijheel → Kamalapur)',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '১.১৬ কিমি (উড়াল)',
    structureBn: 'উড়াল (Elevated)',
    targetBn: 'লক্ষ্য: ২০২৭ (চূড়ান্ত নির্মাণাধীন)',
    summaryBn: 'চালু এমআরটি লাইন ৬-কে মতিঝিল থেকে কমলাপুর রেলওয়ে স্টেশন (মাল্টিমোডাল হাব) পর্যন্ত যুক্ত করছে।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m6-1', bn: 'মতিঝিল (চালু)', en: 'Motijheel (Operational)', lat: 23.7330, lon: 90.4172 },
      { key: 'f-m6-2', bn: 'কমলাপুর (নির্মাণাধীন)', en: 'Kamalapur MRT Station', lat: 23.7316, lon: 90.4263 }
    ]
  },
  {
    id: 'mrt1-airport',
    kind: 'mrt',
    status: 'under-construction',
    color: '#e65100',
    nameBn: 'এমআরটি লাইন ১ · বিমানবন্দর রুট (পাতাল মেট্রো)',
    nameEn: 'MRT Line 1 — Airport Route (Underground)',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '১৯.৮৭ কিমি (১২টি পাতাল স্টেশন)',
    structureBn: 'পাতাল মেট্রো (Underground)',
    targetBn: 'নির্মাণাধীন · লক্ষ্য: ২০৩৩',
    summaryBn: 'বাংলাদেশের প্রথম পাতাল মেট্রোরেল; হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দর থেকে কমলাপুর পর্যন্ত।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m1a-1', bn: 'বিমানবন্দর', en: 'Hazrat Shahjalal Airport', lat: 23.8514, lon: 90.4084 },
      { key: 'f-m1a-2', bn: 'বিমানবন্দর টার্মিনাল ৩', en: 'Airport Terminal 3', lat: 23.8428, lon: 90.4060 },
      { key: 'f-m1a-3', bn: 'খিলক্ষেত', en: 'Khilkhet', lat: 23.8300, lon: 90.4202 },
      { key: 'f-m1a-4', bn: 'নদ্দা', en: 'Nadda', lat: 23.8124, lon: 90.4231 },
      { key: 'f-m1a-5', bn: 'নতুন বাজার (ইন্টারচেঞ্জ)', en: 'Notun Bazar Interchange', lat: 23.7979, lon: 90.4237 },
      { key: 'f-m1a-6', bn: 'উত্তর বাড্ডা', en: 'Uttar Badda', lat: 23.7862, lon: 90.4254 },
      { key: 'f-m1a-7', bn: 'বাড্ডা', en: 'Badda', lat: 23.7767, lon: 90.4257 },
      { key: 'f-m1a-8', bn: 'আফতাবনগর', en: 'Aftabnagar', lat: 23.7675, lon: 90.4255 },
      { key: 'f-m1a-9', bn: 'রামপুরা', en: 'Rampura', lat: 23.7615, lon: 90.4210 },
      { key: 'f-m1a-10', bn: 'মালিবাগ', en: 'Malibagh', lat: 23.7495, lon: 90.4126 },
      { key: 'f-m1a-11', bn: 'রাজারবাগ', en: 'Rajarbagh', lat: 23.7398, lon: 90.4178 },
      { key: 'f-m1a-12', bn: 'কমলাপুর', en: 'Kamalapur', lat: 23.7316, lon: 90.4263 }
    ]
  },
  {
    id: 'mrt1-purbachal',
    kind: 'mrt',
    status: 'under-construction',
    color: '#f57c00',
    nameBn: 'এমআরটি লাইন ১ · পূর্বাচল শাখা (উড়াল)',
    nameEn: 'MRT Line 1 — Purbachal Branch (Elevated)',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '১১.৩৭ কিমি (৯ স্টেশন · পিতলগঞ্জ ডিপো)',
    structureBn: 'উড়াল (Elevated)',
    targetBn: 'নির্মাণাধীন · লক্ষ্য: ২০৩৩',
    summaryBn: 'নতুন বাজার থেকে ৩০০ ফিট সড়ক হয়ে পূর্বাচল টার্মিনাল ও পিতলগঞ্জ ডিপো পর্যন্ত উড়াল মেট্রো শাখা।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m1p-1', bn: 'নতুন বাজার', en: 'Notun Bazar', lat: 23.7979, lon: 90.4237 },
      { key: 'f-m1p-2', bn: 'জোয়ার সাহারা', en: 'Joar Sahara', lat: 23.8165, lon: 90.4265 },
      { key: 'f-m1p-3', bn: 'বোয়ালিয়া', en: 'Boalia', lat: 23.8220, lon: 90.4460 },
      { key: 'f-m1p-4', bn: 'মাস্তুল', en: 'Mastul', lat: 23.8260, lon: 90.4645 },
      { key: 'f-m1p-5', bn: 'পূর্বাচল পশ্চিম', en: 'Purbachal West', lat: 23.8315, lon: 90.4835 },
      { key: 'f-m1p-6', bn: 'পূর্বাচল সেন্টার', en: 'Purbachal Center', lat: 23.8365, lon: 90.5005 },
      { key: 'f-m1p-7', bn: 'পূর্বাচল পূর্ব', en: 'Purbachal East', lat: 23.8415, lon: 90.5170 },
      { key: 'f-m1p-8', bn: 'পূর্বাচল টার্মিনাল', en: 'Purbachal Terminal', lat: 23.8455, lon: 90.5315 },
      { key: 'f-m1p-9', bn: 'পিতলগঞ্জ ডিপো', en: 'Pitalganj Depot', lat: 23.8510, lon: 90.5415 }
    ]
  },
  {
    id: 'mrt5-north',
    kind: 'mrt',
    status: 'under-construction',
    color: '#7c3aed',
    nameBn: 'এমআরটি লাইন ৫ (উত্তর রুট) · হেমায়েতপুর ↔ ভাটারা',
    nameEn: 'MRT Line 5 (Northern Route) — Hemayetpur ↔ Bhatara',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '২০ কিমি (১৩.৫ কিমি পাতাল + ৬.৫ কিমি উড়াল · ১৪ স্টেশন)',
    structureBn: 'পাতাল ও উড়াল (Underground + Elevated)',
    targetBn: 'নির্মাণাধীন · লক্ষ্য: ২০৩২',
    summaryBn: 'সাভারের হেমায়েতপুর থেকে গাবতলী, মিরপুর ১, মিরপুর ১০, বনানী ও গুলশান ২ হয়ে ভাটারা পর্যন্ত পূর্ব–পশ্চিম মেট্রো।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m5n-1', bn: 'হেমায়েতপুর', en: 'Hemayetpur', lat: 23.7955, lon: 90.2715 },
      { key: 'f-m5n-2', bn: 'বলিয়ারপুর', en: 'Baliarpur', lat: 23.7918, lon: 90.2965 },
      { key: 'f-m5n-3', bn: 'বিলামালিয়া', en: 'Bilamalia', lat: 23.7885, lon: 90.3140 },
      { key: 'f-m5n-4', bn: 'আমিনবাজার', en: 'Aminbazar', lat: 23.7848, lon: 90.3315 },
      { key: 'f-m5n-5', bn: 'গাবতলী (ইন্টারচেঞ্জ)', en: 'Gabtoli', lat: 23.7834, lon: 90.3442 },
      { key: 'f-m5n-6', bn: 'দারুস সালাম', en: 'Darus Salam', lat: 23.7890, lon: 90.3510 },
      { key: 'f-m5n-7', bn: 'মিরপুর ১', en: 'Mirpur 1', lat: 23.7956, lon: 90.3537 },
      { key: 'f-m5n-8', bn: 'মিরপুর ১০ (ইন্টারচেঞ্জ)', en: 'Mirpur 10', lat: 23.8069, lon: 90.3687 },
      { key: 'f-m5n-9', bn: 'মিরপুর ১৪', en: 'Mirpur 14', lat: 23.7988, lon: 90.3865 },
      { key: 'f-m5n-10', bn: 'কচুক্ষেত', en: 'Kachukhet', lat: 23.7944, lon: 90.3914 },
      { key: 'f-m5n-11', bn: 'বনানী', en: 'Banani', lat: 23.7937, lon: 90.4066 },
      { key: 'f-m5n-12', bn: 'গুলশান ২', en: 'Gulshan 2', lat: 23.7947, lon: 90.4143 },
      { key: 'f-m5n-13', bn: 'নতুন বাজার (ইন্টারচেঞ্জ)', en: 'Notun Bazar', lat: 23.7979, lon: 90.4237 },
      { key: 'f-m5n-14', bn: 'ভাটারা', en: 'Bhatara', lat: 23.7985, lon: 90.4368 }
    ]
  },
  {
    id: 'mrt5-south',
    kind: 'mrt',
    status: 'planned',
    color: '#c026d3',
    nameBn: 'এমআরটি লাইন ৫ (দক্ষিণ রুট) · গাবতলী ↔ দাশেরকান্দি',
    nameEn: 'MRT Line 5 (Southern Route) — Gabtoli ↔ Dasherkandi',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '১৭.২০ কিমি (১৩.১০ কিমি পাতাল · ১৫ স্টেশন)',
    structureBn: 'পাতাল ও উড়াল (Underground + Elevated)',
    targetBn: 'একনেক অনুমোদিত · লক্ষ্য: ২০৩৩',
    summaryBn: 'গাবতলী থেকে শ্যামলী, আসাদ গেট, কারওয়ান বাজার, হাতিরঝিল ও আফতাবনগর হয়ে দাশেরকান্দি পর্যন্ত।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m5s-1', bn: 'গাবতলী', en: 'Gabtoli', lat: 23.7834, lon: 90.3442 },
      { key: 'f-m5s-2', bn: 'টেকনিক্যাল', en: 'Technical', lat: 23.7805, lon: 90.3526 },
      { key: 'f-m5s-3', bn: 'কল্যাণপুর', en: 'Kalyanpur', lat: 23.7777, lon: 90.3602 },
      { key: 'f-m5s-4', bn: 'শ্যামলী', en: 'Shyamoli', lat: 23.7747, lon: 90.3654 },
      { key: 'f-m5s-5', bn: 'কলেজ গেট', en: 'College Gate', lat: 23.7688, lon: 90.3688 },
      { key: 'f-m5s-6', bn: 'আসাদ গেট', en: 'Asad Gate', lat: 23.7604, lon: 90.3728 },
      { key: 'f-m5s-7', bn: 'রাসেল স্কয়ার', en: 'Russell Square', lat: 23.7524, lon: 90.3777 },
      { key: 'f-m5s-8', bn: 'কারওয়ান বাজার (ইন্টারচেঞ্জ)', en: 'Karwan Bazar', lat: 23.7510, lon: 90.3932 },
      { key: 'f-m5s-9', bn: 'হাতিরঝিল', en: 'Hatirjheel', lat: 23.7564, lon: 90.4052 },
      { key: 'f-m5s-10', bn: 'তেজগাঁও', en: 'Tejgaon', lat: 23.7606, lon: 90.4135 },
      { key: 'f-m5s-11', bn: 'আফতাবনগর', en: 'Aftabnagar', lat: 23.7662, lon: 90.4275 },
      { key: 'f-m5s-12', bn: 'আফতাবনগর সেন্টার', en: 'Aftabnagar Center', lat: 23.7652, lon: 90.4400 },
      { key: 'f-m5s-13', bn: 'আফতাবনগর পূর্ব', en: 'Aftabnagar East', lat: 23.7640, lon: 90.4530 },
      { key: 'f-m5s-14', bn: 'নাসিরাবাদ', en: 'Nasirabad', lat: 23.7618, lon: 90.4680 },
      { key: 'f-m5s-15', bn: 'দাশেরকান্দি', en: 'Dasherkandi', lat: 23.7580, lon: 90.4835 }
    ]
  },
  {
    id: 'mrt2',
    kind: 'mrt',
    status: 'planned',
    color: '#2563eb',
    nameBn: 'এমআরটি লাইন ২ · গাবতলী ↔ চট্টগ্রাম রোড (ডেমরা)',
    nameEn: 'MRT Line 2 — Gabtoli ↔ Chattogram Road (Demra)',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '২৩.৫০ কিমি (সম্ভাব্যতা যাচাই পর্যায়ে)',
    structureBn: 'পাতাল ও উড়াল (পরিকল্পিত)',
    targetBn: 'পরিকল্পনাধীন',
    summaryBn: 'গাবতলী থেকে বসিলা, মোহাম্মদপুর, ধানমন্ডি, সায়েন্স ল্যাব, নিউমার্কেট, গুলিস্তান ও কমলাপুর হয়ে ডেমরা/চট্টগ্রাম রোড।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m2-1', bn: 'গাবতলী', en: 'Gabtoli', lat: 23.7834, lon: 90.3442 },
      { key: 'f-m2-2', bn: 'বসিলা', en: 'Bosila', lat: 23.7485, lon: 90.3485 },
      { key: 'f-m2-3', bn: 'মোহাম্মদপুর', en: 'Mohammadpur', lat: 23.7656, lon: 90.3585 },
      { key: 'f-m2-4', bn: 'সাতমসজিদ / ধানমন্ডি', en: 'Satmasjid / Dhanmondi', lat: 23.7488, lon: 90.3698 },
      { key: 'f-m2-5', bn: 'ঝিগাতলা', en: 'Jigatola', lat: 23.7392, lon: 90.3746 },
      { key: 'f-m2-6', bn: 'সায়েন্স ল্যাব', en: 'Science Lab', lat: 23.7387, lon: 90.3834 },
      { key: 'f-m2-7', bn: 'নিউমার্কেট', en: 'New Market', lat: 23.7330, lon: 90.3840 },
      { key: 'f-m2-8', bn: 'আজিমপুর', en: 'Azimpur', lat: 23.7282, lon: 90.3855 },
      { key: 'f-m2-9', bn: 'পলাশী', en: 'Palashi', lat: 23.7273, lon: 90.3895 },
      { key: 'f-m2-10', bn: 'গুলিস্তান', en: 'Gulistan', lat: 23.7252, lon: 90.4112 },
      { key: 'f-m2-11', bn: 'মতিঝিল', en: 'Motijheel', lat: 23.7330, lon: 90.4172 },
      { key: 'f-m2-12', bn: 'কমলাপুর', en: 'Kamalapur', lat: 23.7316, lon: 90.4263 },
      { key: 'f-m2-13', bn: 'মান্ডা', en: 'Manda', lat: 23.7248, lon: 90.4430 },
      { key: 'f-m2-14', bn: 'ডেমরা / সাইনবোর্ড', en: 'Demra / Signboard', lat: 23.7020, lon: 90.4785 },
      { key: 'f-m2-15', bn: 'চট্টগ্রাম রোড', en: 'Chattogram Road', lat: 23.7002, lon: 90.5065 }
    ]
  },
  {
    id: 'mrt4',
    kind: 'mrt',
    status: 'planned',
    color: '#0284c7',
    nameBn: 'এমআরটি লাইন ৪ · কমলাপুর ↔ নারায়ণগঞ্জ (মদনপুর)',
    nameEn: 'MRT Line 4 — Kamalapur ↔ Narayanganj (Madanpur)',
    authority: 'ডিএমটিসিএল (DMTCL)',
    lengthBn: '১৬ কিমি (সম্ভাব্যতা যাচাই পর্যায়ে)',
    structureBn: 'পাতাল ও উড়াল (পরিকল্পিত)',
    targetBn: 'পরিকল্পনাধীন',
    summaryBn: 'কমলাপুর থেকে সায়েদাবাদ, যাত্রাবাড়ী, শনির আখড়া ও সাইনবোর্ড হয়ে নারায়ণগঞ্জের মদনপুর পর্যন্ত পরিকল্পিত রুট।',
    sourceUrl: 'https://dmtcl.gov.bd',
    stops: [
      { key: 'f-m4-1', bn: 'কমলাপুর', en: 'Kamalapur', lat: 23.7316, lon: 90.4263 },
      { key: 'f-m4-2', bn: 'সায়েদাবাদ', en: 'Sayedabad', lat: 23.7158, lon: 90.4252 },
      { key: 'f-m4-3', bn: 'যাত্রাবাড়ী', en: 'Jatrabari', lat: 23.7105, lon: 90.4348 },
      { key: 'f-m4-4', bn: 'শনির আখড়া', en: 'Shonir Akhra', lat: 23.7032, lon: 90.4510 },
      { key: 'f-m4-5', bn: 'সাইনবোর্ড', en: 'Signboard', lat: 23.6945, lon: 90.4832 },
      { key: 'f-m4-6', bn: 'চাষাঢ়া / নারায়ণগঞ্জ', en: 'Chashara / Narayanganj', lat: 23.6285, lon: 90.4995 },
      { key: 'f-m4-7', bn: 'মদনপুর', en: 'Madanpur', lat: 23.6690, lon: 90.5250 }
    ]
  },
  {
    id: 'mono-mr9',
    kind: 'monorail',
    status: 'proposed-monorail',
    color: '#d97706',
    nameBn: 'ঢাকা মনোরেল · MR-9 (কমলাপুর ↔ মাদারটেক)',
    nameEn: 'Dhaka Monorail MR-9 (Priority Route 1)',
    authority: 'ডিটিসিএ ও বুয়েট (DTCA / BUET)',
    lengthBn: '১ম ধাপে অগ্রাধিকারপ্রাপ্ত · পূর্ব ঢাকা ফিডার',
    structureBn: 'উড়াল মনোরেল (Elevated Monorail)',
    targetBn: 'প্রাক-সম্ভাব্যতা সম্পন্ন (ডিসেম্বর ২০২৬)',
    summaryBn: 'ডিসেম্বর ২০২৬-এ চূড়ান্ত হওয়া প্রথম ধাপের ৩টি অগ্রাধিকার মনোরেল রুটের একটি: কমলাপুর থেকে বাসাবো ও সবুজবাগ হয়ে মাদারটেক।',
    sourceUrl: 'https://dtca.gov.bd',
    stops: [
      { key: 'f-mr9-1', bn: 'কমলাপুর (মনোরেল)', en: 'Kamalapur Monorail', lat: 23.7316, lon: 90.4263 },
      { key: 'f-mr9-2', bn: 'বাসাবো', en: 'Basabo', lat: 23.7422, lon: 90.4335 },
      { key: 'f-mr9-3', bn: 'সবুজবাগ', en: 'Sabujbagh', lat: 23.7445, lon: 90.4408 },
      { key: 'f-mr9-4', bn: 'মাদারটেক', en: 'Madartek', lat: 23.7460, lon: 90.4495 }
    ]
  },
  {
    id: 'mono-mr18',
    kind: 'monorail',
    status: 'proposed-monorail',
    color: '#ea580c',
    nameBn: 'ঢাকা মনোরেল · MR-18 (ফার্মগেট ↔ আটিবাজার)',
    nameEn: 'Dhaka Monorail MR-18 (Priority Route 2)',
    authority: 'ডিটিসিএ ও বুয়েট (DTCA / BUET)',
    lengthBn: '১ম ধাপে অগ্রাধিকারপ্রাপ্ত · পশ্চিম ঢাকা ফিডার',
    structureBn: 'উড়াল মনোরেল (Elevated Monorail)',
    targetBn: 'প্রাক-সম্ভাব্যতা সম্পন্ন (ডিসেম্বর ২০২৬)',
    summaryBn: 'ফার্মগেট থেকে আসাদ গেট, মোহাম্মদপুর ও বসিলা হয়ে কেরানীগঞ্জের আটিবাজার পর্যন্ত অগ্রাধিকার মনোরেল করিডোর।',
    sourceUrl: 'https://dtca.gov.bd',
    stops: [
      { key: 'f-mr18-1', bn: 'ফার্মগেট (মনোরেল)', en: 'Farmgate Monorail', lat: 23.7575, lon: 90.3895 },
      { key: 'f-mr18-2', bn: 'আসাদ গেট', en: 'Asad Gate', lat: 23.7604, lon: 90.3728 },
      { key: 'f-mr18-3', bn: 'মোহাম্মদপুর', en: 'Mohammadpur', lat: 23.7656, lon: 90.3585 },
      { key: 'f-mr18-4', bn: 'বসিলা', en: 'Bosila', lat: 23.7485, lon: 90.3485 },
      { key: 'f-mr18-5', bn: 'আটিবাজার (কেরানীগঞ্জ)', en: 'Atibazar (Keraniganj)', lat: 23.7295, lon: 90.3230 }
    ]
  },
  {
    id: 'mono-mr6',
    kind: 'monorail',
    status: 'proposed-monorail',
    color: '#b45309',
    nameBn: 'ঢাকা মনোরেল · MR-6 (আগারগাঁও ↔ ভাকুর্তা)',
    nameEn: 'Dhaka Monorail MR-6 (Priority Route 3)',
    authority: 'ডিটিসিএ ও বুয়েট (DTCA / BUET)',
    lengthBn: '১ম ধাপে অগ্রাধিকারপ্রাপ্ত · উত্তর-পশ্চিম ফিডার',
    structureBn: 'উড়াল মনোরেল (Elevated Monorail)',
    targetBn: 'প্রাক-সম্ভাব্যতা সম্পন্ন (ডিসেম্বর ২০২৬)',
    summaryBn: 'আগারগাঁও মেট্রো স্টেশন থেকে মিরপুর ১ ও গাবতলী হয়ে সাভারের ভাকুর্তা পর্যন্ত অগ্রাধিকার মনোরেল রুট।',
    sourceUrl: 'https://dtca.gov.bd',
    stops: [
      { key: 'f-mr6-1', bn: 'আগারগাঁও (মনোরেল)', en: 'Agargaon Monorail', lat: 23.7785, lon: 90.3801 },
      { key: 'f-mr6-2', bn: 'মিরপুর ১', en: 'Mirpur 1', lat: 23.7956, lon: 90.3537 },
      { key: 'f-mr6-3', bn: 'গাবতলী', en: 'Gabtoli', lat: 23.7834, lon: 90.3442 },
      { key: 'f-mr6-4', bn: 'ভাকুর্তা (সাভার)', en: 'Vakurta (Savar)', lat: 23.7695, lon: 90.3055 }
    ]
  }
];

export const MONORAIL_MASTERPLAN_SUMMARY = {
  titleBn: 'ঢাকা মনোরেল মাস্টারপ্ল্যান (ডিটিসিএ ও বুয়েট · ডিসেম্বর ২০২৬)',
  summaryBn: 'ডিটিসিএ ও বুয়েটের প্রাক-সম্ভাব্যতা যাচাইয়ে মোট ১৮টি রুটে ১৭৫.৮ কিমি ও ১৯৩টি স্টেশনের প্রস্তাব করা হয়েছে। ২১ ডিসেম্বর ২০২৬-এর বৈঠকে প্রথম ধাপে ৩টি রুট (MR-9 কমলাপুর–মাদারটেক, MR-18 ফার্মগেট–আটিবাজার, MR-6 আগারগাঁও–ভাকুর্তা) অগ্রাধিকার পেয়েছে। বৃহত্তর পরিকল্পনায় দক্ষিণখান, উত্তরখান, গোড়ান, হাজারীবাগ ও কামরাঙ্গীরচরের মতো ঘনবসতিপূর্ণ পকেট এলাকাও অন্তর্ভুক্ত রয়েছে।',
  sourceUrl: 'https://dtca.gov.bd'
};

export const FUTURE_INTERCHANGES = [
  { id: 'kamalapur', bn: 'কমলাপুর মাল্টিমোডাল হাব', en: 'Kamalapur Multimodal Hub', lat: 23.7316, lon: 90.4263, noteBn: 'এমআরটি লাইন ৬, ১, ২, ৪, মনোরেল MR-9 ও বাংলাদেশ রেলওয়ের প্রধান ইন্টারচেঞ্জ।' },
  { id: 'notun-bazar', bn: 'নতুন বাজার ইন্টারচেঞ্জ', en: 'Notun Bazar Interchange', lat: 23.7979, lon: 90.4237, noteBn: 'এমআরটি লাইন ১ (বিমানবন্দর ও পূর্বাচল) এবং লাইন ৫ (উত্তর) সংযোগস্থল।' },
  { id: 'gabtoli', bn: 'গাবতলী ইন্টারচেঞ্জ', en: 'Gabtoli Interchange', lat: 23.7834, lon: 90.3442, noteBn: 'এমআরটি লাইন ৫ (উত্তর ও দক্ষিণ), লাইন ২ ও মনোরেল MR-6 সংযোগস্থল।' },
  { id: 'mirpur-10', bn: 'মিরপুর ১০ ইন্টারচেঞ্জ', en: 'Mirpur 10 Interchange', lat: 23.8069, lon: 90.3687, noteBn: 'চালু এমআরটি লাইন ৬ ও নির্মাণাধীন লাইন ৫ (উত্তর) সংযোগস্থল।' },
  { id: 'karwan-bazar', bn: 'কারওয়ান বাজার ইন্টারচেঞ্জ', en: 'Karwan Bazar Interchange', lat: 23.7510, lon: 90.3932, noteBn: 'চালু এমআরটি লাইন ৬ ও অনুমোদিত লাইন ৫ (দক্ষিণ) সংযোগস্থল।' },
  { id: 'motijheel', bn: 'মতিঝিল ইন্টারচেঞ্জ', en: 'Motijheel Interchange', lat: 23.7330, lon: 90.4172, noteBn: 'চালু এমআরটি লাইন ৬ ও পরিকল্পিত লাইন ২ সংযোগস্থল।' },
  { id: 'farmgate', bn: 'ফার্মগেট ইন্টারচেঞ্জ', en: 'Farmgate Interchange', lat: 23.7575, lon: 90.3895, noteBn: 'চালু এমআরটি লাইন ৬ ও প্রস্তাবিত মনোরেল MR-18 সংযোগস্থল।' },
  { id: 'agargaon', bn: 'আগারগাঁও ইন্টারচেঞ্জ', en: 'Agargaon Interchange', lat: 23.7785, lon: 90.3801, noteBn: 'চালু এমআরটি লাইন ৬ ও প্রস্তাবিত মনোরেল MR-6 সংযোগস্থল।' }
];

export function getFutureInterchangeLines(point, maxDeg = 0.0025) {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return [];
  return FUTURE_RAIL_LINES.filter((line) =>
    line.stops.some((s) => Math.hypot(s.lat - point.lat, s.lon - point.lon) <= maxDeg)
  );
}
