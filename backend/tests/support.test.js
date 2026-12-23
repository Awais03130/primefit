import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSupportAnswer, handoffReply, numbersIn } from '../src/services/supportGuard.js';
import { GYM_INFO, HANDOFF_REPLY } from '../src/config/gymInfo.js';

const facts = { ...GYM_INFO, membershipPlans: [{ name: 'Monthly', days: 30, pricePKR: 3000 }, { name: 'Quarterly', days: 90, pricePKR: 8000 }] };

test('numbers are read without thousands commas or trailing punctuation', () => {
  assert.deepEqual(numbersIn('Rs 3,000. Open 6:00 to 11pm.'), ['3000', '6:00', '11']);
});

test('answers built from the gym info pass', () => {
  assert.equal(checkSupportAnswer('We are open Monday to Saturday, 6am to 11pm.', facts).ok, true);
  assert.equal(checkSupportAnswer('Hum Monday se Saturday 6:00 se 11:00 tak khule hain.', facts).ok, true);
  assert.equal(checkSupportAnswer('Monthly plan Rs 3,000 for 30 days, Quarterly Rs 8000 for 90 days.', facts).ok, true);
  assert.equal(checkSupportAnswer('Welcome to MyPrimeFit! Ask about timings, fees, location or joining.', facts).ok, true);
});

test('a number that is not in the gym info is held back', () => {
  const r = checkSupportAnswer('The monthly plan is Rs 2500.', facts);
  assert.equal(r.ok, false);
  assert.match(r.why, /2500/);
  assert.equal(checkSupportAnswer('Call us on 0300 1234567.', facts).ok, false);
  assert.equal(checkSupportAnswer('We open at 5am.', facts).ok, false);
});

test('nutrition talk is never answered automatically', () => {
  assert.equal(checkSupportAnswer('A roti has about 120 calories.', facts).ok, false);
  assert.equal(checkSupportAnswer('Eat more protein after training.', facts).ok, false);
});

test('empty and very long answers are held back', () => {
  assert.equal(checkSupportAnswer('', facts).ok, false);
  assert.equal(checkSupportAnswer('a'.repeat(601), facts).ok, false);
});

test('the coach-will-reply message follows the opening hours in Karachi time', () => {
  // 23 December 2026 is a Wednesday; Karachi is UTC+5.
  assert.equal(handoffReply(new Date('2026-12-23T05:00:00Z')), HANDOFF_REPLY.open); // Wed 10:00
  assert.equal(handoffReply(new Date('2026-12-23T00:59:00Z')), HANDOFF_REPLY.closed); // Wed 05:59
  assert.equal(handoffReply(new Date('2026-12-23T01:00:00Z')), HANDOFF_REPLY.open); // Wed 06:00
  assert.equal(handoffReply(new Date('2026-12-23T18:00:00Z')), HANDOFF_REPLY.closed); // Wed 23:00
  assert.equal(handoffReply(new Date('2026-12-27T07:00:00Z')), HANDOFF_REPLY.closed); // Sun 12:00
  assert.equal(handoffReply(new Date('2026-12-26T17:30:00Z')), HANDOFF_REPLY.open); // Sat 22:30
});
