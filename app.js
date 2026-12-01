'use strict';

const STAGES = {
  'Ankommen': '#5B93B5',
  'Spüren':   '#6B8F5E',
  'Begegnen': '#C0623F',
  'Zuhören':  '#8A6FA8',
  'Teilen':   '#C9963A',
  'Wachsen':  '#A0785A',
};
const MIDDLE = ['Spüren', 'Begegnen', 'Zuhören', 'Teilen'];
const KEY = 'begegnung-demo-v1';
const byId = Object.fromEntries(CARDS.map(c => [c.id, c]));

/* ---------- Speicher (localStorage) ---------- */
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') return { used: s.used || {}, notes: s.notes || [], sessions: s.sessions || [], draw: (s.draw && s.draw.plan) ? s.draw : null };
  } catch (e) {}
  return { used: {}, notes: [], sessions: [], draw: null };
}
let state = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}

/* ---------- Hilfen ---------- */
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function soft(col, f) {
  const c = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
  return '#' + c.map(v => Math.round(v * f + 255 * (1 - f)).toString(16).padStart(2, '0')).join('');
}
function vars(stage) {
  const c = STAGES[stage];
  return `--c:${c};--t:${soft(c, .12)};--t2:${soft(c, .3)}`;
}
function dots(n) {
  let s = '<svg class="dots" viewBox="0 0 20 6" width="30" height="9" aria-label="Tiefe ' + n + ' von 3">';
  for (let i = 0; i < 3; i++) s += `<circle cx="${3 + i * 7}" cy="3" r="2.4" fill="${i < n ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width=".9"/>`;
  return s + '</svg>';
}
function fmtDate(ts) {
  return new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtDateTime(ts) {
  return new Date(ts).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function pick(list) {
  const fresh = list.filter(c => !state.used[c.id]);
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(Math.random() * pool.length)];
}
// Ablauf je nach Anzahl: A = Ankommen, M = Spüren/Begegnen/Zuhören/Teilen, W = Wachsen, X = alle
const PLANS = { 1: ['X'], 2: ['A', 'M'], 3: ['A', 'M', 'W'] };
const LABELS = { A: 'Zum Beginn', M: 'Die Begegnung', W: 'Zum Abschluss', X: 'Eure Karte' };
function poolFor(kind) {
  if (kind === 'A') return CARDS.filter(c => c.stage === 'Ankommen');
  if (kind === 'W') return CARDS.filter(c => c.stage === 'Wachsen');
  if (kind === 'M') return CARDS.filter(c => MIDDLE.includes(c.stage));
  return CARDS;
}
function drawSlot(kind, exclude) {
  return pick(poolFor(kind).filter(c => c.id !== exclude)).id;
}
function newDraw(n) {
  const plan = PLANS[n] || PLANS[3];
  state.draw = { plan, ids: plan.map(k => drawSlot(k)), ts: Date.now(), before: {}, after: {} };
  save();
}

const WEATHER = [
  ['sonnig', '☀️'], ['heiter', '🌤️'], ['bewölkt', '☁️'], ['neblig', '🌫️'], ['windig', '🌬️'], ['stürmisch', '⛈️'],
];
const wIcon = w => (WEATHER.find(x => x[0] === w) || ['', ''])[1];
function weatherBox(phase, title, sub) {
  const d = state.draw;
  const rows = [1, 2].map(person => `<div class="wrow"><span class="who">${person}</span>${WEATHER.map(([w, ic]) =>
    `<button class="wchip${d[phase][person] === w ? ' on' : ''}" data-w="${phase}|${person}|${w}" aria-label="${w}"><span>${ic}</span><small>${w}</small></button>`).join('')}</div>`).join('');
  return `<section class="weather"><div class="wtitle"><b>${title}</b><span>${sub}</span></div>${rows}</section>`;
}
function syncSession() {
  const d = state.draw;
  if (!d || !d.ts) return;
  const has = Object.keys(d.before).length || Object.keys(d.after).length;
  const i = state.sessions.findIndex(x => x.ts === d.ts);
  const rec = { ts: d.ts, cards: [...d.ids], before: { ...d.before }, after: { ...d.after } };
  if (!has) { if (i >= 0) state.sessions.splice(i, 1); return; }
  if (i >= 0) state.sessions[i] = rec; else state.sessions.push(rec);
}

/* ---------- Bausteine ---------- */
function cardTile(c) {
  const used = state.used[c.id];
  const n = state.notes.filter(x => x.card === c.id).length;
  return `<a class="tile${used ? ' used' : ''}" href="#card/${c.id}" style="${vars(c.stage)}">
    <span class="tile-nr">${c.nr}</span>
    <span class="tile-main"><span class="tile-title">${esc(c.title)}</span>
      <span class="tile-meta">${esc(c.dur)}${n ? ` · ${n} Notiz${n > 1 ? 'en' : ''}` : ''}</span></span>
    <span class="tile-end">${used ? '<span class="check" aria-label="genutzt">✓</span>' : ''}${dots(c.depth)}</span>
  </a>`;
}

function fullCard(c) {
  const steps = c.steps.map(s => `<li>${esc(s)}</li>`).join('');
  return `<article class="card" style="${vars(c.stage)}">
    <header><span class="stage">${esc(c.stage.toUpperCase())}</span><span class="nr">${c.nr}</span></header>
    <h1>${esc(c.title)}</h1>
    <p class="intro">${esc(c.intro)}</p>
    <ol>${steps}</ol>
    <div class="q"><span>Nachspüren</span>${esc(c.q)}</div>
    <footer><span>zu zweit · ${esc(c.dur)}</span><span class="depth">${dots(c.depth)}</span></footer>
  </article>`;
}

/* ---------- Ansichten ---------- */
function viewStart() {
  const flow = Object.entries(STAGES).map(([s, c]) => `<li style="--k:${c}"><i></i>${esc(s)}</li>`).join('');
  let drawn = '';
  const d = state.draw;
  if (d && d.plan && d.ids && d.ids.every(id => byId[id])) {
    const n = d.ids.length;
    if (!d.before) { d.before = {}; d.after = {}; d.ts = Date.now(); }
    drawn = `<section class="draw">
      ${weatherBox('before', 'Check-in', 'Wie ist dein inneres Wetter gerade?')}
      <h2>${n === 1 ? 'Eure Karte' : n === 2 ? 'Eure zwei Karten' : 'Eure drei Karten'}</h2>
      ${d.ids.map((id, i) => `<div class="slot"><div class="slot-label">${LABELS[d.plan[i]]}
        <button class="link" data-redraw="${i}">andere Karte</button></div>${cardTile(byId[id])}</div>`).join('')}
      ${weatherBox('after', 'Check-out', 'Und wie ist es jetzt?')}
    </section>`;
  }
  const usedCount = Object.keys(state.used).length;
  return `<section class="guide card" style="--c:#6E6A64;--t:#F4F2EE;--t2:#E6E2DA">
      <header><span class="stage">SO SPIELT IHR</span></header>
      <h1>Raum für alles, was sich zeigt</h1>
      <p class="intro">Für eine Begegnung zieht ihr drei Karten: eine aus <b style="color:${STAGES['Ankommen']}">Ankommen</b> für den Beginn, eine aus <b style="color:${STAGES['Spüren']}">Spüren</b>, <b style="color:${STAGES['Begegnen']}">Begegnen</b>, <b style="color:${STAGES['Zuhören']}">Zuhören</b> oder <b style="color:${STAGES['Teilen']}">Teilen</b> und eine aus <b style="color:${STAGES['Wachsen']}">Wachsen</b> zum Abschluss.</p>
      <ul class="flow">${flow}</ul>
      <p class="small">Lasst euch Zeit zwischen den einzelnen Schritten. Es gibt kein Richtig und kein Falsch. Jede und jeder darf jederzeit „Stopp“ sagen oder eine Karte zurücklegen. Die Punkte unten rechts zeigen, wie tief eine Karte geht.</p>
      <footer><span></span><span class="depth">${dots(3)}</span></footer>
    </section>
    ${drawn}
    <div class="drawbar"><span>${drawn ? 'Neu ziehen' : 'Karten ziehen'}</span>
      <div class="drawbtns">
        <button class="btn" data-draw="1">1 Karte</button>
        <button class="btn" data-draw="2">2 Karten</button>
        <button class="btn" data-draw="3">3 Karten</button>
      </div></div>
    <p class="hint">Eine Karte kommt aus allen Kategorien, zwei aus Ankommen und Spüren, Begegnen, Zuhören oder Teilen. Gezogen werden zuerst Karten, die ihr noch nicht genutzt habt. ${usedCount ? `Genutzt: ${usedCount} von ${CARDS.length}.` : `In dieser Demo sind ${CARDS.length} Karten.`}</p>`;
}

function viewOverview() {
  const groups = Object.keys(STAGES).map(s => {
    const list = CARDS.filter(c => c.stage === s);
    const used = list.filter(c => state.used[c.id]).length;
    return `<section class="group" style="${vars(s)}">
      <h2><i></i>${esc(s)}<span class="count">${used}/${list.length} genutzt</span></h2>
      ${list.map(cardTile).join('')}
    </section>`;
  }).join('');
  return `<h1 class="page">Kategorien und Karten</h1>
    <p class="hint">Sechs Kategorien mit je vier Karten aus dem Deck. Die Punkte zeigen, wie tief eine Karte geht.</p>
    ${groups}`;
}

function viewCard(id) {
  const c = byId[id];
  if (!c) return viewOverview();
  const used = state.used[c.id];
  const notes = state.notes.filter(n => n.card === c.id).sort((a, b) => b.ts - a.ts);
  const list = notes.map(n => `<li><div class="note-head"><span>${fmtDateTime(n.ts)}</span>
      <button class="link" data-del="${n.ts}">löschen</button></div><p>${esc(n.text)}</p></li>`).join('');
  return `<a class="back" href="#overview">‹ Alle Karten</a>
    ${fullCard(c)}
    <button class="btn${used ? ' done' : ''}" data-used="${c.id}">${used ? `✓ Genutzt am ${fmtDate(used)}` : 'Als genutzt markieren'}</button>
    <section class="notes" style="${vars(c.stage)}">
      <h2>Eure Erfahrungen</h2>
      <textarea id="note" rows="4" placeholder="Was habt ihr erlebt? Was hat sich gezeigt?"></textarea>
      <button class="btn small" data-addnote="${c.id}">Notiz speichern</button>
      ${list ? `<ul class="note-list">${list}</ul>` : ''}
    </section>
    <p class="hint">Notizen bleiben nur auf diesem Gerät gespeichert.</p>`;
}

function viewNotes() {
  const notes = [...state.notes].sort((a, b) => b.ts - a.ts);
  const list = notes.map(n => {
    const c = byId[n.card];
    if (!c) return '';
    return `<li style="${vars(c.stage)}"><div class="note-head"><a href="#card/${c.id}"><i></i>${esc(c.stage)} ${c.nr} · ${esc(c.title)}</a>
      <span>${fmtDateTime(n.ts)}</span></div><p>${esc(n.text)}</p>
      <div class="note-foot"><button class="link" data-del="${n.ts}">löschen</button></div></li>`;
  }).join('');
  const fmtW = (o, p) => o[p] ? `${wIcon(o[p])} ${o[p]}` : '–';
  const sess = [...state.sessions].sort((a, b) => b.ts - a.ts).map(x => {
    const cards = x.cards.map(id => byId[id]).filter(Boolean).map(c => `<a href="#card/${c.id}" style="${vars(c.stage)}"><i></i>${esc(c.title)}</a>`).join('');
    const rows = [1, 2].filter(p => x.before[p] || x.after[p]).map(p =>
      `<div class="wline"><span class="who">${p}</span>${fmtW(x.before, p)} <span class="arrow">→</span> ${fmtW(x.after, p)}</div>`).join('');
    return `<li><div class="note-head"><span>${fmtDateTime(x.ts)}</span><button class="link" data-delsess="${x.ts}">löschen</button></div><div class="scards">${cards}</div>${rows}</li>`;
  }).join('');
  const any = notes.length || state.sessions.length;
  return `<h1 class="page">Eure Notizen</h1>
    ${any ? `<button class="btn" data-act="export">Alle Notizen kopieren</button>
    <p class="hint" id="export-msg">Kopiert alles als Text in die Zwischenablage, mit der jeweiligen Karte dazu.</p>` : ''}
    ${sess ? `<h2 class="sub">Inneres Wetter</h2><ul class="note-list sessions">${sess}</ul><h2 class="sub">Notizen zu Karten</h2>` : ''}
    ${list ? `<ul class="note-list all">${list}</ul>` : '<p class="empty">Noch keine Notizen. Öffnet eine Karte und schreibt nach der Übung auf, was ihr erlebt habt.</p>'}
    <p class="hint">Alles wird nur auf diesem Gerät gespeichert (im Browser), nichts wird hochgeladen.</p>
    ${any ? '<button class="btn ghost danger" data-act="delnotes">Alle Notizen löschen</button>' : ''}
    ${notes.length || state.sessions.length || Object.keys(state.used).length ? '<button class="btn ghost danger" data-act="reset">Alles zurücksetzen (auch genutzte Karten)</button>' : ''}`;
}

/* ---------- Export ---------- */
function exportText() {
  const cardRef = c => c ? `${c.stage} ${c.nr} · ${c.title}` : 'Karte';
  const items = [
    ...state.notes.map(n => ({ ts: n.ts, text: `[${cardRef(byId[n.card])}] ${fmtDateTime(n.ts)}\n${n.text}` })),
    ...state.sessions.map(x => {
      const cards = x.cards.map(id => cardRef(byId[id])).join(', ');
      const rows = [1, 2].filter(p => x.before[p] || x.after[p])
        .map(p => `Person ${p}: ${x.before[p] || '–'} → ${x.after[p] || '–'}`).join('\n');
      return { ts: x.ts, text: `[Inneres Wetter] ${fmtDateTime(x.ts)}\nKarten: ${cards}${rows ? '\n' + rows : ''}` };
    }),
  ].sort((a, b) => a.ts - b.ts);
  return `Begegnung · Notizen (Export ${new Date().toLocaleString('de-DE')})\n\n` + items.map(i => i.text).join('\n\n');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove();
  return ok;
}

/* ---------- Router ---------- */
function render() {
  const h = location.hash.slice(1) || 'start';
  const [name, arg] = h.split('/');
  const view = document.getElementById('view');
  const id = arg ? decodeURIComponent(arg) : '';
  view.innerHTML = name === 'overview' ? viewOverview()
    : name === 'notes' ? viewNotes()
    : name === 'card' ? viewCard(id)
    : viewStart();
  const tab = name === 'card' ? 'overview' : (['overview', 'notes'].includes(name) ? name : 'start');
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.go === tab));
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.go) { location.hash = t.dataset.go; return; }
  if (t.dataset.w) {
    const [phase, person, w] = t.dataset.w.split('|');
    const d = state.draw;
    if (d[phase][person] === w) delete d[phase][person]; else d[phase][person] = w;
    syncSession(); save();
    t.closest('.wrow').querySelectorAll('.wchip').forEach(b => b.classList.toggle('on', b === t && d[phase][person] === w));
    return;
  }
  if (t.dataset.draw) { newDraw(+t.dataset.draw); render(); return; }
  if (t.dataset.redraw !== undefined) {
    const i = +t.dataset.redraw;
    state.draw.ids[i] = drawSlot(state.draw.plan[i], state.draw.ids[i]); syncSession(); save(); render(); return;
  }
  if (t.dataset.used) {
    const id = t.dataset.used;
    if (state.used[id]) delete state.used[id]; else state.used[id] = Date.now();
    save(); render(); return;
  }
  if (t.dataset.addnote) {
    const ta = document.getElementById('note');
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    state.notes.push({ card: t.dataset.addnote, ts: Date.now(), text });
    if (!state.used[t.dataset.addnote]) state.used[t.dataset.addnote] = Date.now();
    save(); render(); return;
  }
  if (t.dataset.del) {
    if (confirm('Diese Notiz löschen?')) {
      state.notes = state.notes.filter(n => String(n.ts) !== t.dataset.del);
      save(); render();
    }
    return;
  }
  if (t.dataset.act === 'export') {
    const text = exportText();
    copyText(text).then(ok => {
      const msg = document.getElementById('export-msg');
      if (ok) { t.textContent = '✓ Kopiert'; msg.textContent = 'Jetzt einfach im Chat einfügen.'; }
      else { msg.innerHTML = 'Kopieren ging nicht automatisch. Markiere den Text unten und kopiere ihn.<textarea class="exportbox" rows="8" readonly></textarea>'; msg.querySelector('textarea').value = text; }
      setTimeout(() => { if (t.isConnected) t.textContent = 'Alle Notizen kopieren'; }, 2500);
    });
    return;
  }
  if (t.dataset.delsess) {
    if (confirm('Diesen Check-in löschen?')) {
      state.sessions = state.sessions.filter(x => String(x.ts) !== t.dataset.delsess);
      if (state.draw && String(state.draw.ts) === t.dataset.delsess) { state.draw.before = {}; state.draw.after = {}; }
      save(); render();
    }
    return;
  }
  if (t.dataset.act === 'delnotes') {
    if (confirm('Alle Notizen und Check-ins löschen? Genutzte Karten bleiben markiert.')) {
      state.notes = []; state.sessions = [];
      if (state.draw) { state.draw.before = {}; state.draw.after = {}; }
      save(); render();
    }
    return;
  }
  if (t.dataset.act === 'reset') {
    if (confirm('Alle genutzten Karten, Notizen und Check-ins auf diesem Gerät löschen?')) {
      state = { used: {}, notes: [], sessions: [], draw: null }; save(); render();
    }
  }
});

/* ---------- Installation ---------- */
const ua = navigator.userAgent;
const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const box = document.getElementById('install');
const how = document.getElementById('install-how');
const ibtn = document.getElementById('install-btn');
let deferred = null;
function dismissed() { try { return localStorage.getItem(KEY + '-install') === 'x'; } catch (e) { return false; } }

if (!standalone && !dismissed()) {
  if (isIOS) {
    how.innerHTML = 'Tippe in Safari unten auf <b>Teilen</b> <svg class="share" viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg> und dann auf <b>„Zum Home-Bildschirm“</b>.';
  } else {
    how.innerHTML = 'Öffne das Browser-Menü (⋮) und wähle <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.';
  }
  box.hidden = false;
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferred = e;
  if (!standalone && !dismissed() && !isIOS) {
    how.textContent = 'Dann öffnet sich „Begegnung“ wie eine eigene App, auch ohne Internet.';
    ibtn.hidden = false; box.hidden = false;
  }
});
ibtn.addEventListener('click', async () => {
  if (!deferred) return;
  deferred.prompt();
  await deferred.userChoice;
  deferred = null; box.hidden = true;
});
document.getElementById('install-close').addEventListener('click', () => {
  box.hidden = true;
  try { localStorage.setItem(KEY + '-install', 'x'); } catch (e) {}
});
window.addEventListener('appinstalled', () => { box.hidden = true; });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

render();
