// Pure functions: no DOM, no storage. Dates are "YYYY-MM-DD", times are "HH:MM".
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAYS_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');
const utc = (d) => new Date(d + 'T12:00:00Z');
export const today = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const addDays = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const weekday = (d) => (utc(d).getUTCDay() + 6) % 7; // 0 = Monday
export const weekOf = (d) => { const mon = addDays(d, -weekday(d)); return Array.from({ length: 7 }, (_, i) => addDays(mon, i)); };
export const dayNum = (d) => Number(d.slice(8));
export const longDate = (d) => `${dayNum(d)} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const endTime = (b) => toTime(toMin(b.time) + b.dur);

export const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  return a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};
export const money = (n) => `$${String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',')}`;
export const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');

export const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
export const onDay = (list, d) => list.filter((b) => b.date === d).sort(byTime);
export const total = (list) => list.reduce((s, b) => s + (b.price || 0), 0);

export function conflicts(list, b) {
  const s = toMin(b.time), e = s + b.dur;
  return onDay(list, b.date).filter((x) => x.id !== b.id && toMin(x.time) < e && toMin(x.time) + x.dur > s);
}

export function validate(b) {
  if (!norm(b.client)) return 'Enter the client name';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) return 'Choose a date';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time || '')) return 'Choose a time';
  if (!(b.dur > 0)) return 'Choose a duration';
  if (!(b.price >= 0)) return 'The price must be a number';
  return '';
}

// Clients are not a separate table: they are collected from the bookings.
export function clients(list, query = '') {
  const map = new Map();
  for (const b of [...list].sort(byTime)) {
    const key = norm(b.client);
    const c = map.get(key) || { key, name: b.client, phone: '', visits: [] };
    c.name = b.client;
    if (b.phone) c.phone = b.phone;
    c.visits.push(b);
    map.set(key, c);
  }
  const q = norm(query), digits = q.replace(/\D/g, '');
  return [...map.values()]
    .filter((c) => !q || c.key.includes(q) || (digits.length > 2 && c.phone.replace(/\D/g, '').includes(digits)) || c.visits.some((v) => norm(v.service).includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

// Procedures the owner used before, most frequent first, with their latest price and duration.
export function services(list) {
  const map = new Map();
  for (const b of [...list].sort(byTime)) {
    const key = norm(b.service);
    if (!key) continue;
    map.set(key, { name: b.service, dur: b.dur, price: b.price, n: (map.get(key)?.n || 0) + 1 });
  }
  return [...map.values()].sort((a, b) => b.n - a.n);
}

export function hourRows(list, from = 9, to = 19) {
  const first = Math.min(from, ...list.map((b) => Math.floor(toMin(b.time) / 60)));
  const last = Math.max(to, ...list.map((b) => Math.min(23, Math.ceil((toMin(b.time) + b.dur) / 60) - 1)));
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const h = first + i, s = h * 60;
    return {
      hour: h,
      items: list.filter((b) => Math.floor(toMin(b.time) / 60) === h),
      busy: list.some((b) => toMin(b.time) < s && toMin(b.time) + b.dur >= s + 60),
    };
  });
}

export const makeBackup = (list) => JSON.stringify({ app: 'client-notebook-en', version: 1, savedAt: new Date().toISOString(), bookings: list }, null, 1);

export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a notebook backup file'); }
  if (data?.app !== 'client-notebook-en' || !Array.isArray(data.bookings)) throw new Error('This is not a notebook backup file');
  const ok = data.bookings.map(clean).filter((b) => b.id && !validate(b));
  if (data.bookings.length && !ok.length) throw new Error('No readable bookings in this file');
  return ok;
}
export const clean = (b) => ({
  id: String(b?.id || ''), date: String(b?.date || ''), time: String(b?.time || ''), dur: Number(b?.dur), client: String(b?.client || '').trim(),
  phone: String(b?.phone || '').trim(), service: String(b?.service || '').trim(), price: Number(b?.price || 0), note: String(b?.note || '').trim(), sample: Boolean(b?.sample),
});
export const merge = (mine, theirs) => [...new Map([...mine, ...theirs].map((b) => [b.id, b])).values()];

export function samples(d) {
  const [mon] = weekOf(d);
  const row = (n, date, time, dur, client, phone, service, price, note = '') => ({ id: 'sample-' + n, date, time, dur, client, phone, service, price, note, sample: true });
  return [
    row(1, d, '10:00', 60, 'Olivia Sample', '+1 555 010 0001', 'Manicure', 45),
    row(2, d, '11:30', 90, 'Irene Example', '+1 555 010 0002', 'Pedicure', 65, 'Prefers quiet music'),
    row(3, d, '15:00', 120, 'Mary Test', '', 'Extensions', 110),
    row(4, addDays(d, -28), '10:00', 60, 'Olivia Sample', '', 'Manicure', 45),
    row(5, addDays(d, -56), '12:00', 60, 'Olivia Sample', '', 'Manicure', 40),
    row(6, addDays(d, 1), '09:30', 60, 'Sophie Example', '+1 555 010 0003', 'Manicure', 45),
    row(7, addDays(d, 1), '13:00', 90, 'Julia Sample', '', 'Pedicure', 65),
    row(8, addDays(mon, d === addDays(mon, 4) ? 3 : 4), '16:00', 60, 'Anna Test', '', 'Manicure', 45),
  ];
}
