import * as L from './logic.js';
const KEY = 'client-notebook', META = 'client-notebook-meta';
const $ = (s, r = document) => r.querySelector(s);
// Every value goes in as text, so a client name can never become markup.
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false)); return e;
};
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const state = { tab: 'day', date: L.today(), query: '', list: read(KEY, []), meta: read(META, {}) };
const form = $('#form'), f = $('form', form), fields = f.elements;
let editing = null, toastTimer;

function put(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { toast('Не вдалося зберегти: у телефоні немає місця або сховище вимкнене'); return false; }
}
function commit(list) { if (!put(KEY, list)) return false; state.list = list; render(); return true; }
function toast(text, action, run) {
  const t = $('#toast'); clearTimeout(toastTimer);
  t.replaceChildren(h('span', {}, text), action ? h('button', { type: 'button', onclick: () => { t.hidden = true; run(); } }, action) : '');
  // An open dialog covers everything outside it, so the message moves inside.
  (document.querySelector('dialog[open]') || document.body).append(t);
  t.hidden = false; toastTimer = setTimeout(() => { t.hidden = true; }, action ? 7000 : 3500);
}
const count = (n) => `${n} ${L.plural(n, 'запис', 'записи', 'записів')}`;
const go = (tab, date) => { state.tab = tab; if (date) state.date = date; render(); scrollTo(0, 0); };

function item(b) {
  return h('button', { class: 'item', type: 'button', onclick: () => openForm(b) },
    h('b', {}, b.client), h('span', { class: 't' }, `${b.time}–${L.endTime(b)}`),
    h('small', {}, [b.service, b.note].filter(Boolean).join('. ')), b.price ? h('small', { class: 'p' }, L.money(b.price)) : '');
}
function strip() {
  const now = L.today();
  return h('div', { class: 'strip' },
    h('button', { class: 'step', type: 'button', 'aria-label': 'Попередній тиждень', onclick: () => go('day', L.addDays(state.date, -7)) }, '‹'),
    L.weekOf(state.date).map((d, i) => h('button', { type: 'button', class: [d === now && 'now', L.onDay(state.list, d).length && 'has'].filter(Boolean).join(' '), 'aria-label': `${L.DAYS_FULL[i]}, ${L.longDate(d)}, ${count(L.onDay(state.list, d).length)}`, 'aria-current': d === state.date && 'date', onclick: () => go('day', d) }, L.DAYS[i], h('b', {}, String(L.dayNum(d))), h('i'))),
    h('button', { class: 'step', type: 'button', 'aria-label': 'Наступний тиждень', onclick: () => go('day', L.addDays(state.date, 7)) }, '›'));
}
const summary = (list) => h('p', { class: 'sum' }, h('b', {}, count(list.length)), L.total(list) ? [', разом ', h('b', {}, L.money(L.total(list)))] : '');

const views = {
  day() {
    const list = L.onDay(state.list, state.date), now = L.today();
    const out = [h('div', { class: 'top' }, h('div', {}, h('h1', {}, L.longDate(state.date)), h('p', {}, L.DAYS_FULL[L.weekday(state.date)] + (state.date === now ? ', сьогодні' : ''))),
      state.date !== now && h('button', { class: 'pill', type: 'button', onclick: () => go('day', now) }, 'Сьогодні')), strip()];
    if (!state.list.length) out.push(h('div', { class: 'pad' }, h('div', { class: 'note' }, h('b', {}, 'Блокнот порожній'), h('span', {}, 'Натисніть на потрібну годину або на кнопку внизу. Щоб спершу роздивитися, додайте вигадані записи, потім їх можна прибрати одним натисканням.'), h('button', { class: 'second', type: 'button', onclick: addSamples }, 'Показати приклад'))));
    out.push(h('div', { class: 'sheet' }, L.hourRows(list).map((r) => {
      const t = L.toTime(r.hour * 60);
      return h('div', { class: 'row' }, h('div', { class: 'hour' }, t), h('div', { class: 'slot' },
        r.items.map(item), !r.items.length && (r.busy ? h('div', { class: 'busy' }, 'зайнято') : h('button', { class: 'free', type: 'button', 'aria-label': `Записати на ${t}`, onclick: () => openForm(null, { time: t }) }, 'Записати'))));
    })), list.length ? summary(list) : '');
    return out;
  },
  week() {
    const days = L.weekOf(state.date), now = L.today(), all = days.flatMap((d) => L.onDay(state.list, d));
    return [h('div', { class: 'top' }, h('div', {}, h('h1', {}, 'Тиждень'), h('p', {}, `${L.longDate(days[0])} – ${L.longDate(days[6])}`)),
      h('div', {}, h('button', { class: 'pill', type: 'button', 'aria-label': 'Попередній тиждень', onclick: () => go('week', L.addDays(state.date, -7)) }, '‹'), ' ', h('button', { class: 'pill', type: 'button', 'aria-label': 'Наступний тиждень', onclick: () => go('week', L.addDays(state.date, 7)) }, '›'))),
      h('div', { class: 'sheet' }, days.map((d, i) => { const list = L.onDay(state.list, d); return h('div', { class: 'row wday' }, h('div', { class: 'hour' + (d === now ? ' now' : '') }, L.DAYS[i], h('b', {}, String(L.dayNum(d)))),
        h('div', { class: 'slot' }, list.map((b) => h('button', { type: 'button', onclick: () => openForm(b) }, h('span', {}, b.time), [b.client, b.service].filter(Boolean).join(', '))), !list.length && h('button', { class: 'none', type: 'button', onclick: () => go('day', d) }, 'Вільно'))); })), summary(all)];
  },
  clients() {
    const box = h('div');
    const fill = () => {
      const list = L.clients(state.list, state.query), now = L.today();
      box.replaceChildren(list.length ? h('ul', { class: 'list' }, list.map((c) => { const past = c.visits.filter((v) => v.date <= now).at(-1), next = c.visits.find((v) => v.date > now);
        return h('li', {}, h('button', { type: 'button', onclick: () => openClient(c.key) }, h('b', {}, c.name), h('small', {}, count(c.visits.length)), h('small', {}, next ? `Наступний: ${L.longDate(next.date)}, ${next.time}` : past ? `Останній: ${L.longDate(past.date)}` : ''))); }))
        : h('p', { class: 'empty' }, state.list.length ? 'Нікого не знайдено. Перевірте ім’я, процедуру або номер.' : 'Клієнти з’являться тут після першого запису.'));
    };
    const s = h('input', { class: 'search', type: 'search', placeholder: 'Ім’я, телефон або процедура', 'aria-label': 'Пошук клієнта', autocomplete: 'off', oninput: (e) => { state.query = e.target.value; fill(); } });
    s.value = state.query; fill();
    return [h('div', { class: 'top' }, h('h1', {}, 'Клієнти')), h('div', { class: 'pad' }, s), box];
  },
  backup() {
    const real = state.list.filter((b) => !b.sample).length, sample = state.list.length - real;
    const last = state.meta.saved ? `Остання копія: ${L.longDate(state.meta.saved)}.` : 'Копії ще немає.';
    return [h('div', { class: 'top' }, h('div', {}, h('h1', {}, 'Копія'), h('p', {}, `${count(state.list.length)} у блокноті`))), h('div', { class: 'pad' },
      h('div', { class: 'note' }, h('b', {}, 'Записи є лише на цьому телефоні'), h('span', {}, `Раз на тиждень зберігайте копію у «Файли». З неї можна відновити блокнот на новому телефоні. ${last}`)),
      h('button', { class: 'main', type: 'button', onclick: exportFile }, 'Зберегти копію'), h('button', { class: 'second', type: 'button', onclick: () => $('#file').click() }, 'Відновити з копії'),
      sample ? h('button', { class: 'second', type: 'button', onclick: () => { const old = state.list; if (commit(old.filter((b) => !b.sample))) toast('Приклади прибрано', 'Повернути', () => commit(old)); } }, 'Прибрати приклади') : '',
      !standalone() && h('div', { class: 'note' }, h('b', {}, 'Як поставити на iPhone'), h('span', {}, 'Відкрийте сторінку в Safari, натисніть «Поділитися», потім «На початковий екран». Зробіть це до перших записів: у значка на екрані свій окремий блокнот.')))];
  },
};
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function render() {
  $('#view').replaceChildren(...views[state.tab]().filter(Boolean));
  for (const b of document.querySelectorAll('#tabs button')) b.dataset.tab === state.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  $('#add').hidden = state.tab === 'backup';
}

function draft() {
  const v = (n) => fields[n].value.trim();
  const price = v('price').replace(/\s/g, '').replace(',', '.');
  return { id: editing?.id || '', date: v('date'), time: v('time').slice(0, 5), dur: Number(v('dur')), client: v('client').replace(/\s+/g, ' '), phone: v('phone'), service: v('service'), price: price === '' ? 0 : Number(price), note: v('note'), sample: false };
}
function setDur(min) {
  const opts = [...new Set([15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, min])].sort((a, b) => a - b);
  fields.dur.replaceChildren(...opts.map((m) => h('option', { value: m }, m < 60 ? `${m} хв` : `${Math.floor(m / 60)} год${m % 60 ? ` ${m % 60} хв` : ''}`))); fields.dur.value = min;
}
function hints() {
  const typed = L.norm(fields.client.value), found = typed && !editing ? L.clients(state.list, typed).filter((c) => c.key !== typed && c.key.includes(typed)).slice(0, 3) : [];
  $('#client-hints').replaceChildren(...found.map((c) => h('button', { type: 'button', onclick: () => { fields.client.value = c.name; fields.phone.value ||= c.phone; const last = c.visits.at(-1); if (!fields.service.value && last.service) useService(last); hints(); } }, c.name)));
  const s = L.norm(fields.service.value);
  $('#service-hints').replaceChildren(...L.services(state.list).filter((x) => L.norm(x.name) !== s && (!s || L.norm(x.name).includes(s))).slice(0, 4).map((x) => h('button', { type: 'button', onclick: () => { useService({ service: x.name, dur: x.dur, price: x.price }); hints(); } }, x.name)));
  const b = draft(), hit = L.validate({ ...b, client: 'x' }) ? [] : L.conflicts(state.list, b), c = $('#clash');
  c.hidden = !hit.length; c.textContent = hit.length ? `На цей час уже є: ${hit.map((x) => `${x.client}, ${x.time}–${L.endTime(x)}`).join('; ')}. Зберегти все одно можна.` : '';
}
function useService(x) { fields.service.value = x.service; setDur(x.dur); fields.price.value = x.price || ''; }
function openForm(b, preset = {}) {
  editing = b; const x = b || { date: state.date, time: '', client: '', phone: '', service: '', price: '', note: '', dur: 60, ...preset };
  if (!b && !x.time) { // first free hour of the day
    const list = L.onDay(state.list, x.date); let m = 9 * 60; while (m < 19 * 60 && L.conflicts(list, { id: '', date: x.date, time: L.toTime(m), dur: 60 }).length) m += 30; x.time = L.toTime(m);
  }
  setDur(x.dur); for (const n of ['client', 'phone', 'service', 'date', 'time', 'note']) fields[n].value = x[n]; fields.price.value = x.price || '';
  $('#form-title').textContent = b ? 'Запис' : 'Новий запис'; $('#existing').hidden = !b; $('#error').hidden = true; hints();
  if (!form.open) form.showModal(); form.scrollTop = 0; if (!b && !x.client) fields.client.focus(); else $('[data-close]', form).focus();
}
f.addEventListener('input', hints);
f.addEventListener('submit', (e) => {
  e.preventDefault(); const b = draft(), err = L.validate(b);
  if (err) { $('#error').textContent = err; $('#error').hidden = false; form.scrollTop = 0; return; }
  b.id ||= crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  const old = state.date; state.date = b.date;
  if (commit([...state.list.filter((x) => x.id !== b.id), b])) { form.close(); toast(editing ? 'Зміни збережено' : `Записано: ${L.longDate(b.date)}, ${b.time}`); } else state.date = old;
});
$('#existing').addEventListener('click', (e) => { const n = Number(e.target.dataset.repeat); if (n) { const b = draft(); openForm(null, { ...b, note: '', date: L.addDays(b.date || state.date, n) }); } });
$('#delete').addEventListener('click', () => { const gone = editing; if (commit(state.list.filter((x) => x.id !== gone.id))) { form.close(); toast('Запис видалено', 'Повернути', () => commit([...state.list, gone])); } });

function openClient(key) {
  const c = L.clients(state.list).find((x) => x.key === key); if (!c) return; const d = $('#client');
  $('#client-title').textContent = c.name;
  $('#client-body').replaceChildren(...[c.phone && h('a', { class: 'second', href: 'tel:' + c.phone.replace(/[^\d+]/g, '') }, `Подзвонити ${c.phone}`),
    h('button', { class: 'main', type: 'button', onclick: () => { const v = c.visits.at(-1); d.close(); openForm(null, { client: c.name, phone: c.phone, service: v.service, dur: v.dur, price: v.price, date: L.today() > state.date ? L.today() : state.date }); } }, 'Записати знову'),
    h('p', {}, `${count(c.visits.length)}, разом ${L.money(L.total(c.visits))}`),
    ...[...c.visits].reverse().map((b) => h('button', { class: 'item', type: 'button', onclick: () => { d.close(); openForm(b); } }, h('b', {}, `${L.longDate(b.date)} ${b.date.slice(0, 4)}`), h('span', { class: 't' }, b.time), h('small', {}, [b.service, b.note].filter(Boolean).join('. ')), b.price ? h('small', { class: 'p' }, L.money(b.price)) : ''))].filter(Boolean));
  d.showModal(); d.scrollTop = 0;
}
function addSamples() { if (commit(L.merge(state.list, L.samples(L.today())))) { go('day', L.today()); toast('Це вигадані записи. Прибрати їх можна в розділі «Копія»'); } }

async function exportFile() {
  const name = `zapysy-${L.today()}.json`, file = new File([L.makeBackup(state.list)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = h('a', { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
    state.meta.saved = L.today(); put(META, state.meta); render(); toast('Копію передано. Перевірте, що файл зберігся');
  } catch (e) { if (e.name !== 'AbortError') toast('Не вдалося зберегти копію, спробуйте ще раз'); }
}
$('#file').addEventListener('change', async (e) => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { const old = state.list, got = L.readBackup(await file.text()); if (commit(L.merge(old, got))) toast(`Відновлено: ${count(got.length)}`, 'Скасувати', () => commit(old)); }
  catch (err) { toast(err.message); }
});
$('#add').addEventListener('click', () => openForm(null));
$('#tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]')?.dataset.tab; if (t) go(t); });
document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });
for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => document.body.append($('#toast')));
// Left open overnight: move on to the new day.
let seen = L.today(); document.addEventListener('visibilitychange', () => { const n = L.today(); if (!document.hidden && n !== seen) { if (state.date === seen) state.date = n; seen = n; if (!form.open) render(); } });
addEventListener('storage', (e) => { if (e.key === KEY) { state.list = read(KEY, []); render(); } });
render(); navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
