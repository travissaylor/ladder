import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  dayNumber,
  FIRST_DATE_KEY,
  formatCountdown,
  formatDateKey,
  isDateKey,
  localDateKey,
  msUntilTomorrow,
} from '../src/core/dates.ts';

test('localDateKey uses the local calendar date', () => {
  assert.equal(localDateKey(new Date(2026, 11, 20, 0, 0, 0)), '2026-12-20');
  assert.equal(localDateKey(new Date(2026, 11, 20, 23, 59, 59)), '2026-12-20');
  assert.equal(localDateKey(new Date(2027, 0, 5, 9, 30)), '2027-01-05');
});

test('dayNumber counts calendar days from the first puzzle', () => {
  assert.equal(dayNumber(FIRST_DATE_KEY), 1);
  assert.equal(dayNumber('2026-12-21'), 2);
  assert.equal(dayNumber('2027-12-20'), 366);
  assert.equal(dayNumber('2026-12-19'), 0);
});

test('dayNumber moves by exactly one across daylight-saving changes', () => {
  assert.equal(dayNumber('2027-03-15') - dayNumber('2027-03-14'), 1);
  assert.equal(dayNumber('2027-11-08') - dayNumber('2027-11-07'), 1);
});

test('addDays steps over month and year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(addDays('2026-12-20', 0), '2026-12-20');
});

test('isDateKey accepts only real dates', () => {
  assert.ok(isDateKey('2026-12-20'));
  assert.ok(!isDateKey('2026-02-30'));
  assert.ok(!isDateKey('2026-2-3'));
  assert.ok(!isDateKey('today'));
});

test('msUntilTomorrow measures to the next local midnight', () => {
  assert.equal(msUntilTomorrow(new Date(2026, 11, 20, 23, 59, 30)), 30_000);
  assert.equal(msUntilTomorrow(new Date(2026, 11, 20, 0, 0, 0)), 86_400_000);
});

test('formatCountdown pads to hh:mm:ss and never goes negative', () => {
  assert.equal(formatCountdown(3_723_000), '01:02:03');
  assert.equal(formatCountdown(500), '00:00:01');
  assert.equal(formatCountdown(-5), '00:00:00');
});

test('formatDateKey names the day in the key, whatever the time zone', () => {
  assert.equal(formatDateKey('2026-12-20', 'en-GB'), 'Sun 20 Dec');
});
