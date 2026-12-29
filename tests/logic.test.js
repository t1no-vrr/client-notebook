import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../logic.js';
const b = (o) => ({ id: '1', date: '2026-12-29', time: '10:00', dur: 60, client: 'Олена', phone: '', service: 'Манікюр', price: 450, note: '', ...o });
test('dates cross months, years and daylight saving', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(L.addDays('2027-03-27', 1), '2027-03-28'); assert.equal(L.addDays('2027-03-28', 1), '2027-03-29');
  assert.equal(L.addDays('2028-02-28', 1), '2028-02-29'); assert.equal(L.weekday('2026-12-29'), 1);
  assert.deepEqual(L.weekOf('2027-01-03')[0], '2026-12-28'); assert.equal(L.weekOf('2026-12-28')[6], '2027-01-03');
});
test('conflicts: touching is fine, overlapping is not', () => {
  const list = [b({ id: 'a' })];
  assert.equal(L.conflicts(list, b({ id: 'n', time: '11:00' })).length, 0); assert.equal(L.conflicts(list, b({ id: 'n', time: '09:00' })).length, 0);
  assert.equal(L.conflicts(list, b({ id: 'n', time: '10:30' })).length, 1); assert.equal(L.conflicts(list, b({ id: 'n', time: '09:30', dur: 180 })).length, 1);
  assert.equal(L.conflicts(list, b({ id: 'a' })).length, 0); assert.equal(L.conflicts(list, b({ id: 'n', date: '2026-12-30' })).length, 0);
});
test('validation', () => {
  assert.equal(L.validate(b()), ''); assert.ok(L.validate(b({ client: '  ' }))); assert.ok(L.validate(b({ time: '25:00' }))); assert.ok(L.validate(b({ dur: 0 }))); assert.ok(L.validate(b({ price: NaN }))); assert.ok(L.validate(b({ date: '' })));
});
test('clients are grouped by name and searchable', () => {
  const list = [b({ id: '1' }), b({ id: '2', client: ' олена ', date: '2026-11-01', phone: '+38 067 111 22 33' }), b({ id: '3', client: 'Ірина', service: 'Педикюр' })];
  assert.equal(L.clients(list).length, 2); assert.equal(L.clients(list, 'ОЛЕ')[0].visits.length, 2); assert.equal(L.clients(list, '0671112')[0].key, 'олена'); assert.equal(L.clients(list, 'педик')[0].key, 'ірина'); assert.equal(L.clients(list, 'яяя').length, 0);
});
test('services remember the latest price', () => {
  const s = L.services([b({ id: '1', date: '2026-01-01', price: 400 }), b({ id: '2', price: 500, dur: 75 })]);
  assert.deepEqual([s[0].price, s[0].dur, s[0].n], [500, 75, 2]);
});
test('hour rows stretch to fit early and late bookings', () => {
  assert.equal(L.hourRows([]).length, 11); const r = L.hourRows([b({ time: '07:15' }), b({ id: '2', time: '20:30', dur: 90 }), b({ id: '3', time: '12:30', dur: 150 })]);
  assert.equal(r[0].hour, 7); assert.equal(r.at(-1).hour, 21); assert.equal(r.find((x) => x.hour === 13).busy, true); assert.equal(r.find((x) => x.hour === 15).busy, false);
  assert.equal(L.hourRows([b({ time: '23:30', dur: 180 })]).at(-1).hour, 23);
});
test('backup round trip, bad files are refused', () => {
  const list = [b(), b({ id: '2', client: '<b>Ім’я</b>' })]; assert.deepEqual(L.readBackup(L.makeBackup(list)).map((x) => x.client), ['Олена', '<b>Ім’я</b>']);
  assert.throws(() => L.readBackup('hello')); assert.throws(() => L.readBackup('{"bookings":[]}')); assert.throws(() => L.readBackup('{"app":"client-notebook","bookings":[{"id":"1"}]}'));
  assert.equal(L.merge(list, [b({ price: 1 })]).length, 2);
});
test('words and money', () => {
  assert.deepEqual([1, 2, 5, 11, 12, 21, 22, 112].map((n) => L.plural(n, 'запис', 'записи', 'записів')), ['запис', 'записи', 'записів', 'записів', 'записів', 'запис', 'записи', 'записів']);
  assert.equal(L.money(1234567), '1\u00a0234\u00a0567\u00a0грн'); assert.equal(L.money(0), '0\u00a0грн'); assert.equal(L.endTime(b({ time: '23:30' })), '00:30');
});
test('samples never overlap', () => { for (const d of L.weekOf('2026-12-29')) { const s = L.samples(d); for (const x of s) assert.equal(L.conflicts(s, x).length, 0); } });
