import test from 'node:test';
import assert from 'node:assert/strict';
import {services} from '../data/intercity/timetable.js';
import {trains} from '../data/intercity/routes.js';
import {departures,groupCost,displayClock} from '../assets/js/planning.js';

test('terminal pairs match rail data and service IDs are unique',()=>{
  assert.equal(services.length,80);
  assert.equal(new Set(services.map(s=>s.no)).size,services.length);
  for(const s of services){
    assert.ok(s.from&&s.to&&s.from!==s.to);
    assert.ok(trains.some(([a,b])=>[a,b].includes(s.from)&&[a,b].includes(s.to)),String(s.no));
    for(const time of [s.start,s.end])assert.match(time,/^([01]\d|2[0-3]):[0-5]\d$/);
    assert.ok(s.off>=-1&&s.off<7);
  }
});

test('off days depend on direction and time filter includes the departure minute',()=>{
  const mon='2026-12-28';
  assert.deepEqual(departures('dhaka','coxs-bazar',mon).closed.map(s=>s.no),[814]);
  assert.equal(departures('coxs-bazar','dhaka',mon).routes.length,2);
  const late=departures('dhaka','chattogram',mon,'23:15').routes;
  assert.equal(late.length,1);
  assert.equal(late[0][0].no,742);
  assert.equal(displayClock(late[0][0].arrive),'০৫:১৫ (পরদিন)');
  assert.equal(departures('dhaka','chattogram',mon,'23:16').routes.length,0);
});

test('overnight connections check the onward weekday and minimum transfer',()=>{
  const {routes}=departures('rajshahi','chattogram','2026-12-29','23:00');
  assert.equal(routes.length,1);
  const [a,b]=routes[0];
  assert.equal(a.no,770);
  assert.equal(b.no,704); // Wednesday closure of Sonar Bangla
  assert.equal(b.depart,1440+465);
  assert.ok(b.depart-a.arrive>=90);
  const long=departures('rajshahi','chattogram','2026-12-28','23:00',180);
  assert.equal(long.routes[0][1].no,704);
  assert.deepEqual(departures('dhaka','dhaka','2026-12-28').routes,[]);
});

test('party fares and arrive-by calculation handle a previous-day start',()=>{
  assert.deepEqual(groupCost({fare:250,high:350},3,true),[1500,2100]);
  assert.deepEqual(groupCost({fare:0},2,false),[0,0]);
  assert.equal(displayClock(-30),'২৩:৩০ (আগের দিন)');
});

test('published station calls follow the train direction within scheduled bounds',()=>{
  const trains=services.filter(t=>t.calls);
  assert.deepEqual(trains.map(t=>t.no).sort(),[701,702,703,704]);
  for(const t of trains){
    let last=t.start;
    for(const [name,arrival,departure] of t.calls){
      assert.ok(name && last<arrival && arrival<departure && departure<t.end);
      last=departure;
    }
  }
  const stations=no=>trains.find(t=>t.no===no).calls.map(c=>c[0]);
  assert.deepEqual(stations(703),stations(704).reverse());
});
