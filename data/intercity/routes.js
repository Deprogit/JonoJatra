// Illustrative ranges in BDT and minutes, not operator inventories. See docs/TRAVEL.md.
export const roads=[
 // from, to, km, minutes, non-AC, AC, via, counter enquiries
 ['rajshahi','dhaka',254,360,[620,850],[1000,1600],['natore','jamuna','tangail'],'দেশ ট্রাভেলস / ন্যাশনাল ট্রাভেলস'],
 ['rajshahi','chattogram',515,720,[1250,1550],[1800,2800],['natore','jamuna','dhaka','cumilla','feni'],'দেশ ট্রাভেলস / শ্যামলী এনআর'],
 ['dhaka','chattogram',265,375,[680,950],[1100,2100],['cumilla','feni'],'সৌদিয়া / গ্রিন লাইন'],
 ['dhaka','coxs-bazar',405,630,[1050,1450],[1600,3000],['cumilla','feni','chattogram','dohazari'],'হানিফ / গ্রিন লাইন'],
 ['chattogram','coxs-bazar',150,250,[380,550],[650,1100],['dohazari'],'সৌদিয়া / এস আলম'],
 ['dhaka','sylhet',245,365,[620,900],[1100,1600],['narsingdi','bhairab','habiganj'],'এনা / শ্যামলী'],
 ['dhaka','khulna',215,315,[550,800],[900,1500],['padma','gopalganj'],'সোহাগ / গ্রিন লাইন'],
 ['dhaka','barishal',175,270,[450,650],[800,1200],['padma','madaripur'],'সাকুরা'],
 ['dhaka','rangpur',305,465,[780,1000],[1200,1800],['tangail','jamuna','bogura'],'হানিফ / নাবিল'],
 ['dhaka','mymensingh',120,210,[260,360],[450,650],['gazipur'],'এনা / সৌখিন / আলম এশিয়া'],
 ['dhaka','jashore',195,300,[500,750],[800,1300],['padma','narail'],'সোহাগ'],
 ['rajshahi','khulna',270,405,[680,900],[1000,1500],['ishwardi','kushtia','jashore'],'স্থানীয় কাউন্টার']
];
export const classes=['শোভন চেয়ার','স্নিগ্ধা / এসি চেয়ার','এসি সিট / বার্থ'];
export const trains=[
 ['rajshahi','dhaka',343,330,[[440,560],[830,1050],[1000,1650]],['ishwardi','jamuna','tangail'],'সিল্কসিটি এক্সপ্রেস · রবিবার বন্ধ থাকতে পারে'],
 ['dhaka','chattogram',321,340,[[450,620],[850,1150],[1050,1850]],['bhairab','akhaura','cumilla','feni'],'সুবর্ণ / সোনার বাংলা · ট্রেনভেদে সাপ্তাহিক বন্ধ আলাদা'],
 ['dhaka','coxs-bazar',470,520,[[680,880],[1270,1600],[1550,2600]],['bhairab','akhaura','cumilla','chattogram','dohazari'],'কক্সবাজার এক্সপ্রেস · দিকভেদে বন্ধের দিন দেখুন'],
 ['chattogram','coxs-bazar',150,220,[[200,340],[400,650],null],['dohazari'],'সৈকত / প্রবাল · বন্ধের দিন যাচাই করুন'],
 ['dhaka','sylhet',319,420,[[380,530],[730,1000],[950,1650]],['bhairab','akhaura','moulvibazar'],'পারাবত / উপবন · বন্ধের দিন যাচাই করুন'],
 ['dhaka','khulna',212,240,[[420,580],[800,1080],[1000,1650]],['padma','narail','jashore'],'জাহানাবাদ · বন্ধের দিন যাচাই করুন'],
 ['dhaka','rangpur',380,540,[[505,630],[840,1080],[1010,1650]],['tangail','jamuna','bogura','gaibandha'],'রংপুর / কুড়িগ্রাম এক্সপ্রেস · বন্ধের দিন যাচাই করুন'],
 ['dhaka','mymensingh',123,200,[[145,220],[275,360],[335,550]],['gazipur'],'তিস্তা / অগ্নিবীণা / ব্রহ্মপুত্র · বন্ধের দিন যাচাই করুন'],
 ['rajshahi','khulna',263,380,[[330,470],[630,870],[820,1450]],['ishwardi','kushtia','jashore'],'কপোতাক্ষ / সাগরদাঁড়ি · বন্ধের দিন যাচাই করুন']
];
// Airport to airport, excluding check-in and connection allowances
export const flights={rajshahi:[195,50,3400,6800],chattogram:[228,55,3800,8500],
 'coxs-bazar':[310,70,4500,11000],sylhet:[194,50,3500,7200],jashore:[146,45,3200,6500],nilphamari:[260,60,3800,7600],barishal:[135,40,3200,6500]};
