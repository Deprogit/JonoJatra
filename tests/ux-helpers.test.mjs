import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeQuery,
  matchStopQuery,
  parseVoiceTripQuery,
  estimateFareDetails
} from '../assets/js/ux-helpers.js';

test('normalizeQuery handles Bengali digits, Bengali number words, and whitespace', () => {
  assert.equal(normalizeQuery('মিরপুর ১০'), 'মিরপুর10');
  assert.equal(normalizeQuery('মিরপুর দশ'), 'মিরপুর10');
  assert.equal(normalizeQuery('Farm-Gate'), 'farmgate');
});

test('matchStopQuery supports Banglish phonetic aliases and Dhaka nicknames', () => {
  const farmgate = { bn: 'ফার্মগেট', en: 'Farmgate' };
  const du = { bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'Dhaka University' };
  const mirpur10 = { bn: 'মিরপুর ১০', en: 'Mirpur 10' };

  assert.ok(matchStopQuery(farmgate, 'farmget') > 0);
  assert.ok(matchStopQuery(du, 'tsc') > 0);
  assert.ok(matchStopQuery(du, 'du') > 0);
  assert.ok(matchStopQuery(mirpur10, 'মিরপুর দশ') > 0);
  assert.equal(matchStopQuery(farmgate, 'চট্টগ্রাম'), 0);
});

test('parseVoiceTripQuery splits Bengali and English origin-destination phrases', () => {
  assert.deepEqual(parseVoiceTripQuery('মিরপুর দশ থেকে শাহবাগ যাব'), {
    from: 'মিরপুর দশ',
    to: 'শাহবাগ'
  });
  assert.deepEqual(parseVoiceTripQuery('From Mirpur 10 to Motijheel'), {
    from: 'Mirpur 10',
    to: 'Motijheel'
  });
  assert.deepEqual(parseVoiceTripQuery('ফার্মগেট যেতে চাই।'), {
    single: 'ফার্মগেট'
  });
});

test('estimateFareDetails calculates MRT Pass 10% savings and student bus estimate accurately', () => {
  const trip = {
    fare: 70,
    legs: [
      { mode: 'bus', fare: 20 },
      { mode: 'metro', fare: 50 },
      { mode: 'walk', fare: 0 }
    ]
  };
  const details = estimateFareDetails(trip);
  assert.equal(details.busFare, 20);
  assert.equal(details.metroFare, 50);
  assert.equal(details.metroPassFare, 45);
  assert.equal(details.totalWithPass, 65);
  assert.equal(details.passSavings, 5);
  assert.equal(details.studentBusEstimate, 10);
  assert.equal(details.hasMetro, true);
  assert.equal(details.hasBus, true);
});
