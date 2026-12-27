import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {departureBoard,stationMatches,validSchedule} from '../assets/js/metro.js';
import {stations} from '../assets/js/journey.js';

const data=JSON.parse(readFileSync(new URL('../data/metro-service.json',import.meta.url)));
const at=(day,clock)=>Date.parse(day+'T'+clock+':00+06:00');
const board=(clock,from=0,to=15,day='2026-12-27')=>departureBoard(data,from,to,at(day,clock));

test('all 16 stations match by English and Bangla names and numeric variants',()=>{
  for(const s of stations)for(const name of [s.bn,s.en])assert.equal(stationMatches(name)[0].id,s.id);
  assert.equal(stationMatches('Mirpur-১০')[0].id,5);
  assert.deepEqual(stationMatches('unlisted'),[]);
});

test('the offline timetable has valid ordered time bands',()=>{
  assert.ok(validSchedule(data));
  const malformed=structuredClone(data);
  malformed.days.friday[0][2][1]=0;
  assert.equal(validSchedule(malformed),false);
  assert.equal(validSchedule({...data,revision:1234}),false);
  assert.equal(board('12:00',3,3),null);
});

test('Dhaka time, directional peaks, opposite terminals and station offsets',()=>{
  assert.equal(board('06:29').before,true);
  assert.equal(board('06:30').next,390);
  assert.equal(board('08:41').interval,5);
  assert.equal(board('08:41',15,0).interval,8);
  assert.equal(board('08:41',15,0).first,435);
  assert.equal(board('09:00',5,15).first,402);
  assert.equal(board('09:00',5,0).first,458);
  assert.equal(board('21:50').next,1310);
  assert.equal(board('21:51').ahead,1);
  assert.equal(board('22:30',15,0).next,1350);
  assert.equal(board('22:31',15,0).ahead,1);
});

test('Thursday night, Friday, Saturday, and exceptional closures',()=>{
  assert.equal(board('23:00',0,15,'2026-12-24').first,900);
  assert.equal(board('14:59',0,15,'2026-12-25').before,true);
  assert.equal(board('15:01',15,0,'2026-12-25').first,920);
  assert.equal(board('08:41',0,15,'2026-12-26').interval,8);
  const closed={...data,exceptions:{'2026-12-27':null}};
  assert.equal(departureBoard(closed,0,15,at('2026-12-27','09:30')).ahead,1);
});

test('only recent, unexpired reports for the selected platform override estimates',()=>{
  const now=at('2026-12-27','12:00');
  const iso=ms=>new Date(now+ms).toISOString();
  const report={station:5,towards:15,observedAt:iso(-5000),expiresAt:iso(180000),departure:iso(90000)};
  const feed={...data,reports:[report]};
  assert.equal(departureBoard(feed,5,12,now).wait,2);
  assert.equal(departureBoard(feed,5,0,now).report,undefined);
  assert.equal(departureBoard(feed,6,12,now).report,undefined);
  report.suspended=true;
  assert.equal(departureBoard(feed,5,12,now+120000).report,undefined);
  report.expiresAt=iso(-1);
  assert.equal(departureBoard(feed,5,12,now).report,undefined);
});
