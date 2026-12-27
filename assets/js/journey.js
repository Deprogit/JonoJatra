// Station reference points, not entrances. See docs/MAP_SOURCES.md.
export const stations = [
  ['উত্তরা উত্তর','Uttara North',23.86936,90.36748],
  ['উত্তরা সেন্টার','Uttara Center',23.8598,90.3651],
  ['উত্তরা দক্ষিণ','Uttara South',23.8456,90.36314],
  ['পল্লবী','Pallabi',23.8262,90.3642],
  ['মিরপুর ১১','Mirpur 11',23.8191,90.3653],
  ['মিরপুর ১০','Mirpur 10',23.8084,90.3682],
  ['কাজীপাড়া','Kazipara',23.7992,90.372],
  ['শেওড়াপাড়া','Shewrapara',23.7909,90.3755],
  ['আগারগাঁও','Agargaon',23.77769,90.38021],
  ['বিজয় সরণি','Bijoy Sarani',23.76639,90.3831],
  ['ফার্মগেট','Farmgate',23.7602,90.3865],
  ['কারওয়ান বাজার','Karwan Bazar',23.7513,90.3927],
  ['শাহবাগ','Shahbag',23.7395,90.396],
  ['ঢাকা বিশ্ববিদ্যালয়','Dhaka University',23.73192,90.39646],
  ['বাংলাদেশ সচিবালয়','Bangladesh Secretariat',23.73,90.4075],
  ['মতিঝিল','Motijheel',23.72806,90.41906]
].map(([bn,en,lat,lon],id)=>({id,bn,en,lat,lon}));

export function route(from,to) {
  if (![from,to].every(i=>Number.isInteger(i) && stations[i]) || from===to) return [];
  const segment=stations.slice(Math.min(from,to),Math.max(from,to)+1);
  return from<to ? segment : segment.reverse();
}

export function nearest(lat,lon) {
  const rad=Math.PI/180;
  return stations.map(s=>{
    const a=Math.sin((s.lat-lat)*rad/2)**2 +
      Math.cos(lat*rad)*Math.cos(s.lat*rad)*Math.sin((s.lon-lon)*rad/2)**2;
    return {...s,km:12742*Math.asin(Math.sqrt(a))};
  }).sort((a,b)=>a.km-b.km);
}

export function coverage(records,id) {
  const direct=records.filter(r=>r.districtIds.includes(id));
  if (direct.some(r=>r.verificationStatus==='verified')) return 'verified';
  return direct.some(r=>r.verificationStatus!=='gap') ? 'pending' : 'missing';
}
