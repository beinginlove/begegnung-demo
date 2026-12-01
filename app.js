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

const WEATHER = [
  ['sonnig', '☀️'], ['heiter', '🌤️'], ['bewölkt', '☁️'], ['neblig', '🌫️'], ['windig', '🌬️'], ['stürmisch', '⛈️'],
];
const wVal = w => { const i = WEATHER.findIndex(x => x[0] === w); return i < 0 ? null : 6 - i; };
const wIcon = w => (WEATHER.find(x => x[0] === w) || ['', ''])[1];
const CONN = ['weit weg', 'etwas fern', 'mittendrin', 'nah', 'ganz nah'];
const PLANS = { 1: ['X'], 2: ['A', 'M'], 3: ['A', 'M', 'W'] };
const LABELS = { A: 'Zum Beginn', M: 'Die Begegnung', W: 'Zum Abschluss', X: 'Eure Karte' };
const PCOL = ['#3F6E8C', '#B5553A', '#6B8F5E', '#8A6FA8', '#C9963A', '#7A746C'];

/* ---------- Speicher (localStorage) ---------- */
function blank() { return { people: [], lastPair: [], used: {}, notes: [], sessions: [], flow: null, filter: null }; }
function migrate(s) {
  const st = Object.assign(blank(), s);
  // alte Check-ins (Person 1/2) übernehmen
  const old = (s.sessions || []).filter(x => !x.people);
  if (old.length) {
    const ensure = (id, name) => { if (!st.people.find(p => p.id === id)) st.people.push({ id, name }); };
    ensure('p1', 'Person 1'); ensure('p2', 'Person 2');
    st.sessions = (s.sessions || []).map(x => {
      if (x.people) return x;
      const conv = o => Object.fromEntries(Object.entries(o || {}).map(([k, w]) => ['p' + k, { w }]));
      return { ts: x.ts, people: ['p1', 'p2'], cards: x.cards || [], before: conv(x.before), after: conv(x.after), done: true };
    });
  }
  delete st.draw;
  return st;
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') return migrate(s);
  } catch (e) {}
  return blank();
}
let state = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

/* ---------- Sprache (Deutsch / English) ---------- */
const LANG = () => state.lang || ((navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en');
const T = (de, en) => LANG() === 'en' ? en : de;
const LOC = () => T('de-DE', 'en-GB');
const STAGE_EN = { 'Ankommen': 'Arriving', 'Spüren': 'Sensing', 'Begegnen': 'Meeting', 'Zuhören': 'Listening', 'Teilen': 'Sharing', 'Wachsen': 'Growing' };
const stN = s => T(s, STAGE_EN[s]);
const W_EN = { 'sonnig': 'sunny', 'heiter': 'bright', 'bewölkt': 'cloudy', 'neblig': 'foggy', 'windig': 'windy', 'stürmisch': 'stormy' };
const wN = w => T(w, W_EN[w] || w);
const CONN_EN = ['far away', 'a bit distant', 'in between', 'close', 'very close'];
const connL = v => T(CONN[v - 1], CONN_EN[v - 1]);
const LABELS_EN = { A: 'To begin', M: 'The encounter', W: 'To close', X: 'Your card' };
const labL = k => T(LABELS[k], LABELS_EN[k]);
const Lc = c => (c && LANG() === 'en' && typeof CARDS_EN !== 'undefined' && CARDS_EN[c.id]) ? Object.assign({}, c, CARDS_EN[c.id]) : c;
const andJoin = list => list.length > 1 ? list.slice(0, -1).join(', ') + T(' und ', ' and ') + list[list.length - 1] : (list[0] || '');

/* ---------- Hilfen ---------- */
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function soft(col, f) {
  const c = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
  return '#' + c.map(v => Math.round(v * f + 255 * (1 - f)).toString(16).padStart(2, '0')).join('');
}
const vars = stage => { const c = STAGES[stage]; return `--c:${c};--t:${soft(c, .12)};--t2:${soft(c, .3)}`; };
function dots(n) {
  let s = '<svg class="dots" viewBox="0 0 20 6" width="30" height="9" aria-label="' + T('Tiefe', 'Depth') + ' ' + n + '/3">';
  for (let i = 0; i < 3; i++) s += `<circle cx="${3 + i * 7}" cy="3" r="2.4" fill="${i < n ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width=".9"/>`;
  return s + '</svg>';
}
const fmtDate = ts => new Date(ts).toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDateTime = ts => new Date(ts).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtShort = ts => new Date(ts).toLocaleDateString(LOC(), { day: 'numeric', month: 'numeric' });
const person = id => state.people.find(p => p.id === id);
const pname = id => (person(id) || { name: '?' }).name;
const pcol = id => PCOL[Math.max(0, state.people.findIndex(p => p.id === id)) % PCOL.length];
const cardRef = c => c ? `${stN(c.stage)} ${c.nr} · ${Lc(c).title}` : T('Karte', 'Card');
function connIcon(v) { // zwei Kreise, die sich mit jeder Stufe näher kommen
  const d = [6, 3.5, 1, -1.5, -4][v - 1];
  return `<svg viewBox="0 0 40 20" width="40" height="20"><circle cx="${14 - d}" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="${26 + d}" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
}

const doneCount = () => state.sessions.filter(s => s.done).length;
const DEEP_AFTER = 3; // tiefe Karten (drei Punkte) erst nach ein paar Begegnungen
function pick(list) {
  if (doneCount() < DEEP_AFTER && list.some(c => c.depth < 3)) list = list.filter(c => c.depth < 3);
  const fresh = list.filter(c => !state.used[c.id]);
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(Math.random() * pool.length)];
}
function poolFor(kind) {
  const all = kind === 'A' ? CARDS.filter(c => c.stage === 'Ankommen')
    : kind === 'W' ? CARDS.filter(c => c.stage === 'Wachsen')
    : kind === 'M' ? CARDS.filter(c => MIDDLE.includes(c.stage)) : CARDS;
  const s = cur();
  if (!s || s.people.length !== 1) return all;
  // Solo-Sitzung: nur Karten mit Solo-Zeichen; fehlt eine passende Stufe, aus allen Solo-Karten ziehen
  const solo = all.filter(c => c.solo);
  return solo.length ? solo : CARDS.filter(c => c.solo);
}
const drawSlot = (kind, exclude) => { const l = poolFor(kind); return pick(l.length > 1 ? l.filter(c => c.id !== exclude) : l).id; };
const soloTag = c => c.solo ? `<span class="solo" title="${T('Auch allein möglich', 'Can also be done alone')}">Solo</span>` : '';

/* ---------- Begegnung (geführter Ablauf) ---------- */
const flow = () => state.flow;
const cur = () => flow() && state.sessions.find(x => x.ts === flow().ts);
function startFlow() {
  state.flow = { step: 'who', pick: state.lastPair.filter(id => person(id)) };
  save(); go('start');
}
function setStep(step, extra) { Object.assign(state.flow, { step }, extra || {}); save(); render(); }
function beginSession() {
  const ids = state.flow.pick;
  state.lastPair = [...ids];
  const ts = Date.now();
  state.sessions.push({ ts, people: [...ids], cards: [], plan: [], before: {}, after: {}, done: false });
  setStep('in', { ts, p: 0 });
}
function choosePlan(n) {
  const s = cur(); const plan = PLANS[n];
  s.plan = plan; s.cards = plan.map(k => drawSlot(k));
  setStep('card', { i: 0 });
}
function finishCard() {
  const s = cur(); const f = flow();
  state.used[s.cards[f.i]] = state.used[s.cards[f.i]] || Date.now();
  if (f.i < s.cards.length - 1) setStep('card', { i: f.i + 1 });
  else setStep('out', { p: 0 });
}
function moodAnswered(phase) {
  const s = cur(); const f = flow(); const pid = s.people[f.p]; const a = s[phase][pid] || {};
  if (!(a.w && (a.c || s.people.length < 2))) return;
  setTimeout(() => {
    if (!flow() || flow().step !== (phase === 'before' ? 'in' : 'out') || flow().p !== f.p) return;
    nextMood(phase);
  }, 380);
}
function nextMood(phase) {
  const f = flow();
  if (f.p < cur().people.length - 1) setStep(f.step, { p: f.p + 1 });
  else if (phase === 'before') setStep('time');
  else { cur().done = true; setStep('end'); }
}

/* ---------- Klang (synthetisch, WebAudio) ---------- */
let actx = null;
function audio() {
  if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; actx = new AC(); }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function strike(at, f0) {  // weicher, heller Glockenspiel-Ton (Meditations-Chime)
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + (at || 0);
  const out = ac.createGain(); out.gain.value = 0.22;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
  out.connect(lp); lp.connect(ac.destination);
  [[1, 1, 5.5], [2, .12, 3], [2.76, .1, 2.2], [5.4, .025, 1.2]].forEach(([r, amp, dec]) => {
    [1, 1.0025].forEach(det => {
      const o = ac.createOscillator(); const g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f0 * r * det;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(amp / 2, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dec + .1);
    });
  });
}
const CHIME = [1318.5, 1046.5, 1568, 1174.7];  // E6, C6, G6, D6
// Victorias eigene Aufnahme (sounds/chime.mp3); synthetischer Ton nur als Ersatz, falls sie nicht lädt
let chimeBuf = null, chimeLoading = null;
function loadChime() {
  const ac = audio(); if (!ac || chimeBuf || chimeLoading) return chimeLoading;
  chimeLoading = fetch('sounds/chime.mp3').then(r => r.arrayBuffer())
    .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
    .then(buf => { chimeBuf = buf; }).catch(() => { chimeLoading = null; });
  return chimeLoading;
}
function playChime(at) {
  const ac = audio(); if (!ac) return;
  const src = ac.createBufferSource(); src.buffer = chimeBuf;
  const g = ac.createGain(); g.gain.value = 1;
  src.connect(g); g.connect(ac.destination); src.start(ac.currentTime + (at || 0));
}
const bell = n => {
  const go = () => { for (let i = 0; i < (n || 1); i++) chimeBuf ? playChime(i * 2.2) : strike(i * 1.4, CHIME[i % CHIME.length]); };
  if (chimeBuf) go(); else { const l = loadChime(); l ? l.then(go, go) : go(); }
};
document.addEventListener('click', () => loadChime(), { once: true });

/* ---------- Bildschirm anlassen (Wake Lock) ---------- */
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
['click', 'touchend'].forEach(ev => document.addEventListener(ev, keepAwake, { passive: true }));

/* ---------- Timer ---------- */
// Welche Karten einen Timer haben: 'single' = einmal, 'turns' = zwei Runden nacheinander (abwechselnd); Minuten je Runde
const TIMERS = {
  'Ankommen-1': ['single', 5], 'Ankommen-4': ['single', 3], 'Ankommen-5': ['single', 4], 'Ankommen-8': ['single', 5], 'Ankommen-10': ['single', 5],
  'Spüren-1': ['turns', 2], 'Spüren-5': ['single', 5], 'Spüren-4': ['turns', 5], 'Spüren-7': ['turns', 7],
  'Begegnen-1': ['single', 2], 'Begegnen-2': ['single', 3],
  'Zuhören-1': ['turns', 5], 'Zuhören-2': ['turns', 5], 'Zuhören-3': ['turns', 2], 'Zuhören-5': ['turns', 5],
  'Teilen-1': ['turns', 5], 'Teilen-2': ['turns', 7], 'Teilen-3': ['turns', 5], 'Teilen-6': ['turns', 3],
};
let timer = null; // { card, names, round, total, left, endAt, running, done, between }
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function turnNames() {
  const s = flow() && cur();
  const inFlow = s && (location.hash.slice(1) || 'start') === 'start';
  if (inFlow) return s.people.map(pname);
  return [T('Person 1', 'Person 1'), T('Person 2', 'Person 2')];
}
function timerFor(c) {
  const cfg = TIMERS[c.id];
  if (!cfg) return null;
  const names = cfg[0] === 'turns' ? turnNames() : [];
  const key = c.id + '|' + names.join('|');
  if (!timer || timer.key !== key) {
    const total = cfg[1] * 60000;
    timer = { key, card: c.id, names, rounds: cfg[0] === 'turns' ? Math.max(1, names.length) : 1, round: 0, total, left: total, running: false, done: false, between: false };
  }
  return timer;
}
function timerBox(c) {
  const t = timerFor(c);
  if (!t) return '';
  const frac = t.total ? 1 - t.left / t.total : 0;
  const R = 26, C = 2 * Math.PI * R;
  const turns = t.rounds > 1;
  const who = turns ? esc(t.names[t.round]) : '';
  let sub;
  if (t.done) sub = turns ? T('Alle Runden sind vorbei.', 'All rounds are done.') : '';
  else if (t.between) sub = T(`Wechselt. Jetzt ist <b>${who}</b> dran.`, `Swap. Now it’s <b>${who}</b>’s turn.`);
  else if (turns) sub = T(`Runde ${t.round + 1} von ${t.rounds} · <b>${who}</b> ist dran`, `Round ${t.round + 1} of ${t.rounds} · <b>${who}</b>’s turn`);
  else sub = t.running ? T('Klang am Ende', 'Chime at the end') : T('Timer mit Klang', 'Timer with chime');
  const label = t.running ? T('Pause', 'Pause') : t.done ? T('Neu', 'Reset') : t.between ? 'Start' : t.left < t.total ? T('Weiter', 'Resume') : 'Start';
  return `<section class="timer${t.running ? ' run' : ''}${t.done ? ' done' : ''}${t.between ? ' between' : ''}" style="${vars(c.stage)}">
    <svg class="ring" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="${R}" class="rbg"/>
      <circle cx="32" cy="32" r="${R}" class="rfg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}" id="tring"/></svg>
    <div class="tmain"><span class="ttime" id="ttime">${t.done ? T('Zeit um', 'Time’s up') : mmss(t.left)}</span>
      <span class="tsub">${sub}${turns && !t.running && !t.done && !t.between && t.round === 0 ? T(` · je ${Math.round(t.total / 60000)} Min.`, ` · ${Math.round(t.total / 60000)} min each`) : ''}</span></div>
    <div class="tbtns">
      ${t.running || t.between || t.round > 0 ? '' : `<button class="tadj" data-tadj="-1" aria-label="${T('eine Minute weniger', 'one minute less')}">−</button><button class="tadj" data-tadj="1" aria-label="${T('eine Minute mehr', 'one minute more')}">+</button>`}
      <button class="tgo" data-timer="${t.running ? 'pause' : t.done ? 'reset' : 'start'}">${label}</button>
    </div>
  </section>`;
}
setInterval(() => {
  if (!timer || !timer.running) return;
  timer.left = timer.endAt - Date.now();
  if (timer.left <= 0) {
    timer.running = false;
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (timer.round < timer.rounds - 1) { timer.round++; timer.left = timer.total; timer.between = true; bell(2); }
    else { timer.left = 0; timer.done = true; bell(3); }
    render(true); return;
  }
  const el = document.getElementById('ttime'); if (el) el.textContent = mmss(timer.left);
  const ring = document.getElementById('tring');
  if (ring) { const C = 2 * Math.PI * 26; ring.setAttribute('stroke-dashoffset', C * (timer.left / timer.total)); }
}, 250);

/* ---------- Bausteine ---------- */
function cardTile(c0) {
  const c = Lc(c0);
  const used = state.used[c.id];
  const n = state.notes.filter(x => x.card === c.id).length;
  return `<a class="tile${used ? ' used' : ''}" href="#card/${c.id}" style="${vars(c.stage)}">
    <span class="tile-nr">${c.nr}</span>
    <span class="tile-main"><span class="tile-title">${esc(c.title)}</span>
      <span class="tile-meta">${esc(c.dur)}${n ? ` · ${n} ${T(n > 1 ? 'Einträge' : 'Eintrag', n > 1 ? 'entries' : 'entry')}` : ''}</span></span>
    <span class="tile-end">${soloTag(c)}${used ? `<span class="check" aria-label="${T('genutzt', 'used')}">✓</span>` : ''}${dots(c.depth)}</span>
  </a>`;
}
function fullCard(c0) {
  const c = Lc(c0);
  const steps = c.steps.map(s => `<li>${esc(s)}</li>`).join('');
  return `<article class="card" style="${vars(c.stage)}">
    <header><span class="stage">${esc(stN(c.stage).toUpperCase())}</span><span class="nr">${c.nr}</span></header>
    <h1>${esc(c.title)}</h1>
    <p class="intro">${esc(c.intro)}</p>
    <ol>${steps}</ol>
    <div class="q"><span>${T('Nachspüren', 'Reflect')}</span>${esc(c.q)}</div>
    ${c0.music ? `<div class="music"><span>♪ ${T('Musik-Empfehlung', 'Music suggestion')}</span>„${esc(c0.music.title)}“ · ${esc(c0.music.artist)}<div class="mlinks"><a href="${c0.music.spotify}" target="_blank" rel="noopener">Spotify</a><a href="${c0.music.apple}" target="_blank" rel="noopener">Apple Music</a></div></div>` : ''}
    <footer><span>${c.solo ? T('allein oder zu zweit', 'alone or together') : T('zu zweit', 'together')} · ${esc(c.dur)}</span><span class="depth">${soloTag(c)}${dots(c.depth)}</span></footer>
  </article>`;
}
const WAY = {
  'Ankommen': 'im eigenen Körper und beieinander ankommen.',
  'Spüren': 'in den Körper lauschen und wahrnehmen, was da ist.',
  'Begegnen': 'sich begegnen, mit Blick und Berührung, oft ohne Worte.',
  'Zuhören': 'zuhören, ohne zu lösen, und Raum halten.',
  'Teilen': 'aussprechen, was sonst oft ungesagt bleibt.',
  'Wachsen': 'mitnehmen, was gut tut, und gemeinsam weitergehen.',
};
const WAY_EN = {
  'Ankommen': 'arriving in your own body and with each other.',
  'Spüren': 'listening into the body and noticing what is there.',
  'Begegnen': 'meeting each other through gaze and touch, often without words.',
  'Zuhören': 'listening without fixing, and holding space.',
  'Teilen': 'saying what often remains unsaid.',
  'Wachsen': 'taking with you what does you good, and moving on together.',
};
function aboutCard() {
  const way = Object.entries(STAGES).map(([s, c]) => `<li style="--k:${c}"><i></i><span><b style="color:${c}">${esc(stN(s))}:</b> ${esc(T(WAY[s], WAY_EN[s]))}</span></li>`).join('');
  if (LANG() === 'en') return `<details class="guide card about" style="--c:#6B8F5E;--t:#EEF3EC;--t2:#D5E2D0">
    <summary><span class="stage">WHAT IT’S ABOUT</span><span class="more">read</span></summary>
    <p class="intro">These cards invite you to truly meet each other: with everything that is here right now. It is not about solving problems, but about being human, experiencing real closeness and growing together.</p>
    <h3>How the cards work</h3>
    <ul class="why">
      <li><b>The body first.</b> Every encounter begins with Arriving: feeling your own body, arriving in it and noticing which feelings and impressions are there.</li>
      <li><b>Resources first.</b> Arriving and Sensing strengthen calm and safety in the body. This helps you meet more difficult topics with more clarity and resilience.</li>
      <li><b>Holding space instead of fixing.</b> You listen without judging or giving advice. Everything that shows up is welcome.</li>
      <li><b>Respecting boundaries.</b> Your own and the other person’s. Closeness grows where both feel safe.</li>
    </ul>
    <h3>The path through the six colours</h3>
    <ul class="way">${way}</ul>
  </details>`;
  return `<details class="guide card about" style="--c:#6B8F5E;--t:#EEF3EC;--t2:#D5E2D0">
    <summary><span class="stage">WORUM ES GEHT</span><span class="more">lesen</span></summary>
    <p class="intro">Diese Karten laden euch ein, euch wirklich zu begegnen: mit allem, was gerade da ist. Es geht nicht darum, Probleme zu lösen, sondern darum, Mensch zu sein, echte Nähe zu erleben und miteinander zu wachsen.</p>
    <h3>Wie die Karten wirken</h3>
    <ul class="why">
      <li><b>Zuerst der Körper.</b> Jede Begegnung beginnt mit Ankommen: den eigenen Körper spüren, darin ankommen und wahrnehmen, welche Gefühle und Eindrücke da sind.</li>
      <li><b>Zuerst Ressourcen.</b> Ankommen und Spüren stärken Ruhe und Sicherheit im Körper. So könnt ihr auch mit schwierigeren Themen klarer und resilienter umgehen.</li>
      <li><b>Raum halten statt lösen.</b> Ihr hört zu, ohne zu bewerten oder Ratschläge zu geben. Alles, was sich zeigt, darf da sein.</li>
      <li><b>Grenzen achten.</b> Eure eigenen und die der anderen Person. Nähe entsteht dort, wo sich beide sicher fühlen.</li>
    </ul>
    <h3>Der Weg durch die sechs Farben</h3>
    <ul class="way">${way}</ul>
  </details>`;
}
function guideCard() {
  const flow = Object.entries(STAGES).map(([s, c]) => `<li style="--k:${c}"><i></i>${esc(stN(s))}</li>`).join('');
  const b = s => `<b style="color:${STAGES[s]}">${stN(s)}</b>`;
  if (LANG() === 'en') return `<details class="guide card" style="--c:#6E6A64;--t:#F4F2EE;--t2:#E6E2DA">
    <summary><span class="stage">HOW TO PLAY</span><span class="more">read</span></summary>
    <h1>Space for everything that shows up</h1>
    <p class="intro">For one encounter, draw three cards: one from ${b('Ankommen')} to begin, one from ${b('Spüren')}, ${b('Begegnen')}, ${b('Zuhören')} or ${b('Teilen')}, and one from ${b('Wachsen')} to close.</p>
    <ul class="flow">${flow}</ul>
    <p class="small">Take your time between the individual steps. There is no right and no wrong. Anyone may say “Stop” or put a card back at any time. The dots at the bottom right show how deep a card goes.</p>
    <footer><span></span><span class="depth">${dots(3)}</span></footer>
  </details>`;
  return `<details class="guide card" style="--c:#6E6A64;--t:#F4F2EE;--t2:#E6E2DA">
    <summary><span class="stage">SO SPIELT IHR</span><span class="more">lesen</span></summary>
    <h1>Raum für alles, was sich zeigt</h1>
    <p class="intro">Für eine Begegnung zieht ihr drei Karten: eine aus <b style="color:${STAGES['Ankommen']}">Ankommen</b> für den Beginn, eine aus <b style="color:${STAGES['Spüren']}">Spüren</b>, <b style="color:${STAGES['Begegnen']}">Begegnen</b>, <b style="color:${STAGES['Zuhören']}">Zuhören</b> oder <b style="color:${STAGES['Teilen']}">Teilen</b> und eine aus <b style="color:${STAGES['Wachsen']}">Wachsen</b> zum Abschluss.</p>
    <ul class="flow">${flow}</ul>
    <p class="small">Lasst euch Zeit zwischen den einzelnen Schritten. Es gibt kein Richtig und kein Falsch. Jede und jeder darf jederzeit „Stopp“ sagen oder eine Karte zurücklegen. Die Punkte unten rechts zeigen, wie tief eine Karte geht.</p>
    <footer><span></span><span class="depth">${dots(3)}</span></footer>
  </details>`;
}
function progress(label) {
  const f = flow(); const s = cur();
  const total = 3 + (s && s.cards.length ? s.cards.length : 1);
  let at = { who: 0, in: 1, time: 2, card: 2 + (f.i || 0) + 1, out: total, end: total + 1 }[f.step];
  const bar = Array.from({ length: total + 1 }, (_, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('');
  return `<div class="flowtop"><div class="pbar">${bar}</div>
    <div class="flowrow"><span>${label}</span><button class="link" data-act="pause">${T('später weiter', 'continue later')}</button></div></div>`;
}

/* ---------- Ansichten ---------- */
function viewHome() {
  const last = [...state.sessions].filter(x => x.done).sort((a, b) => b.ts - a.ts)[0];
  const f = flow();
  return `<section class="hero">
      <img class="heroimg" src="icons/icon.svg" alt="">
      <h1>Begegnung</h1>
      <p>${T('Karten für Paare. Nehmt euch Zeit füreinander, Schritt für Schritt.', 'Cards for couples. Take time for each other, step by step.')}</p>
      ${f ? `<button class="btn big" data-act="resume">${T('Begegnung fortsetzen', 'Continue encounter')}</button>
             <button class="link center" data-act="discard">${T('verwerfen und neu beginnen', 'discard and start over')}</button>`
          : `<button class="btn big" data-act="startflow">${T('Begegnung starten', 'Start an encounter')}</button>`}
      ${last ? `<p class="hint center">${T('Zuletzt', 'Last time')}: ${fmtDate(last.ts)} · ${last.people.map(pname).map(esc).join(' & ')}</p>` : ''}
    </section>
    ${aboutCard()}
    ${guideCard()}`;
}

function viewWho() {
  const f = flow();
  const chips = state.people.map(p => `<button class="pchip${f.pick.includes(p.id) ? ' on' : ''}" data-pick="${p.id}" style="--pc:${pcol(p.id)}">${esc(p.name)}</button>`).join('');
  return `${progress(T('Wer ist dabei?', 'Who is here?'))}
    <h2 class="ask">${T('Wer ist heute dabei?', 'Who is here today?')}</h2>
    <p class="hint">${T('Tippt alle an, die dabei sind. Allein: nur deinen Namen.', 'Tap everyone who is taking part. On your own: just your name.')}</p>
    <div class="pchips">${chips}</div>
    <form class="addp" data-form="addp"><input id="newname" maxlength="24" placeholder="${T('Neuer Name', 'New name')}" autocomplete="off"><button class="btn small">+ ${T('Hinzufügen', 'Add')}</button></form>
    <button class="btn big" data-act="begin" ${f.pick.length ? '' : 'disabled'}>${f.pick.length === 1 ? T('Allein weiter', 'Continue on my own') : T('Weiter', 'Continue')}</button>`;
}

function viewMood(phase) {
  const f = flow(); const s = cur();
  const pid = s.people[f.p]; const others = s.people.filter(x => x !== pid).map(pname); const solo = s.people.length < 2;
  const otherTxt = andJoin(others);
  const a = s[phase][pid] || {};
  const name = esc(pname(pid));
  const w = WEATHER.map(([wn, ic]) => `<button class="wbig${a.w === wn ? ' on' : ''}" data-mood="${phase}|w|${wn}"><span>${ic}</span><small>${wN(wn)}</small></button>`).join('');
  const c = CONN.map((lab, i) => `<button class="cbtn${a.c === i + 1 ? ' on' : ''}" data-mood="${phase}|c|${i + 1}">${connIcon(i + 1)}<small>${connL(i + 1)}</small></button>`).join('');
  const before = phase === 'before';
  return `${progress(before ? 'Check-in' : 'Check-out')}
    <div class="who-big" style="--pc:${pcol(pid)}"><span>${name.charAt(0)}</span>${name}</div>
    <h2 class="ask">${before ? T('Wie ist dein inneres Wetter gerade?', 'What is your inner weather right now?') : T('Und wie ist dein inneres Wetter jetzt?', 'And what is your inner weather now?')}</h2>
    <div class="wgrid">${w}</div>
    ${solo ? '' : `<h2 class="ask">${T(`Wie verbunden fühlst du dich ${before ? '' : 'jetzt '}mit ${esc(otherTxt)}?`, `How connected do you feel ${before ? '' : 'now '}to ${esc(otherTxt)}?`)}</h2>
    <div class="cgrid">${c}</div>`}
    <button class="link center" data-act="skipmood">${T('überspringen', 'skip')}</button>`;
}

function viewTime() {
  const opt = (n, t, sub) => `<button class="timebtn" data-plan="${n}"><b>${t}</b><span>${sub}</span></button>`;
  return `${progress(T('Karten', 'Cards'))}
    <h2 class="ask">${T('Wie viel Zeit habt ihr?', 'How much time do you have?')}</h2>
    <p class="res">${T('Zuerst Ressourcen aufbauen: Ankommen und Spüren stärken Ruhe und Sicherheit im Körper. So könnt ihr auch mit schwierigeren Themen klarer und resilienter umgehen, körperlich, emotional und in eurer Beziehung.', 'Build resources first: Arriving and Sensing strengthen calm and safety in the body. This helps you meet more difficult topics with more clarity and resilience, physically, emotionally and in your relationship.')}</p>
    ${doneCount() < DEEP_AFTER ? `<p class="hint">${T(`Die tiefen Karten (drei Punkte) kommen ab eurer ${DEEP_AFTER + 1}. Begegnung dazu. Unter „Karten“ könnt ihr sie jederzeit selbst öffnen.`, `The deep cards (three dots) are added from your ${DEEP_AFTER + 1}th encounter on. You can open them yourselves at any time under “Cards”.`)}</p>` : ''}
    <div class="timegrid">
      ${opt(1, T('Kurz', 'Short'), T('1 Karte aus allen Kategorien', '1 card from all categories'))}
      ${opt(2, T('Mittel', 'Medium'), T('2 Karten: Ankommen und eine Begegnung', '2 cards: Arriving and one encounter'))}
      ${opt(3, T('Lang', 'Long'), T('3 Karten: Ankommen, Begegnung, Wachsen', '3 cards: Arriving, encounter, Growing'))}
    </div>`;
}

function viewFlowCard() {
  const f = flow(); const s = cur();
  const c = byId[s.cards[f.i]];
  const n = s.cards.length;
  const notes = state.notes.filter(x => x.card === c.id && x.session === s.ts);
  const last = f.i === n - 1;
  return `${progress(T(`Karte ${f.i + 1} von ${n}`, `Card ${f.i + 1} of ${n}`) + ` · ${labL(s.plan[f.i])}`)}
    ${fullCard(c)}
    ${timerBox(c)}
    <div class="cardacts"><button class="link" data-act="swap">${T('andere Karte ziehen', 'draw another card')}</button></div>
    <details class="notebox" style="${vars(c.stage)}" ${notes.length ? 'open' : ''}>
      <summary>${notes.length ? `${T('Tagebuch', 'Journal')} (${notes.length})` : T('Eintrag ins Tagebuch', 'Add a journal entry')}</summary>
      ${notes.map(x => `<p class="flownote">${esc(x.text)}</p>`).join('')}
      <textarea id="note" rows="3" placeholder="${T('Was habt ihr erlebt?', 'What did you experience?')}"></textarea>
      <button class="btn small" data-addnote="${c.id}">${T('Speichern', 'Save')}</button>
    </details>
    <div class="navrow">
      ${f.i > 0 ? `<button class="btn ghost" data-act="prevcard">${T('Zurück', 'Back')}</button>` : ''}
      <button class="btn" data-act="nextcard">${last ? T('Weiter zum Check-out', 'On to check-out') : T('Nächste Karte', 'Next card')}</button>
    </div>`;
}

function moodLine(s, pid) {
  const b = s.before[pid] || {}, a = s.after[pid] || {};
  const w = x => x.w ? `${wIcon(x.w)} ${wN(x.w)}` : '–';
  const c = x => x.c ? connL(x.c) : '–';
  return `<div class="mline" style="--pc:${pcol(pid)}"><b>${esc(pname(pid))}</b>
    <span>${w(b)} <i>→</i> ${w(a)}</span>
    ${s.people.length > 1 && (b.c || a.c) ? `<span class="cl">${T('Verbunden', 'Connected')}: ${c(b)} <i>→</i> ${c(a)}</span>` : ''}</div>`;
}

function viewEnd() {
  const s = cur();
  const notes = state.notes.filter(x => x.session === s.ts);
  return `${progress(T('Abschluss', 'Closing'))}
    <h2 class="ask">${s.people.length > 1 ? T('Schön, dass ihr euch Zeit genommen habt.', 'Lovely that you took time for each other.') : T('Schön, dass du dir Zeit genommen hast.', 'Lovely that you took time for yourself.')}</h2>
    <section class="summary">${s.people.map(pid => moodLine(s, pid)).join('')}
      <div class="scards">${s.cards.map(id => byId[id]).map(c => `<a href="#card/${c.id}" style="${vars(c.stage)}"><i></i>${esc(Lc(c).title)}</a>`).join('')}</div>
      ${notes.map(x => `<p class="flownote">${esc(x.text)}</p>`).join('')}
    </section>
    <button class="btn ghost" data-act="exportone">${T('Diese Begegnung kopieren', 'Copy this encounter')}</button>
    <p class="hint center" id="export-msg"></p>
    <button class="btn big" data-act="finish">${T('Fertig', 'Done')}</button>`;
}

function viewStart() {
  const f = flow();
  if (!f) return viewHome();
  if (f.step !== 'who' && !cur()) { state.flow = null; save(); return viewHome(); }
  return f.step === 'who' ? viewWho()
    : f.step === 'in' ? viewMood('before')
    : f.step === 'time' ? viewTime()
    : f.step === 'card' ? viewFlowCard()
    : f.step === 'out' ? viewMood('after')
    : f.step === 'end' ? viewEnd() : viewHome();
}

function viewOverview() {
  const groups = Object.keys(STAGES).map(s => {
    const list = CARDS.filter(c => c.stage === s);
    const used = list.filter(c => state.used[c.id]).length;
    return `<section class="group" style="${vars(s)}">
      <h2><i></i>${esc(stN(s))}<span class="count">${used}/${list.length} ${T('genutzt', 'used')}</span></h2>
      ${list.map(cardTile).join('')}
    </section>`;
  }).join('');
  return `<h1 class="page">${T('Kategorien und Karten', 'Categories and cards')}</h1>
    <p class="hint">${T('Sechs Kategorien mit einer Auswahl aus dem Deck. Die Punkte zeigen, wie tief eine Karte geht. Karten mit <span class="solo">Solo</span> kannst du auch allein machen; in einer Solo-Begegnung werden nur diese gezogen.', 'Six categories with a selection from the deck. The dots show how deep a card goes. Cards marked <span class="solo">Solo</span> can also be done alone; a solo session only draws these.')}</p>
    ${groups}`;
}

function viewCard(id) {
  const c = byId[id];
  if (!c) return viewOverview();
  const used = state.used[c.id];
  const notes = state.notes.filter(n => n.card === c.id).sort((a, b) => b.ts - a.ts);
  const list = notes.map(n => `<li><div class="note-head"><span>${fmtDateTime(n.ts)}</span>
      <button class="link" data-del="${n.ts}">${T('löschen', 'delete')}</button></div><p>${esc(n.text)}</p></li>`).join('');
  return `<a class="back" href="#overview">‹ ${T('Alle Karten', 'All cards')}</a>
    ${fullCard(c)}
    ${timerBox(c)}
    <button class="btn${used ? ' done' : ''}" data-used="${c.id}">${used ? `✓ ${T('Genutzt am', 'Used on')} ${fmtDate(used)}` : T('Als genutzt markieren', 'Mark as used')}</button>
    <section class="notes" style="${vars(c.stage)}">
      <h2>${T('Tagebuch', 'Journal')}</h2>
      <textarea id="note" rows="4" placeholder="${T('Was habt ihr erlebt? Was hat sich gezeigt?', 'What did you experience? What showed up?')}"></textarea>
      <button class="btn small" data-addnote="${c.id}">${T('Eintrag speichern', 'Save entry')}</button>
      ${list ? `<ul class="note-list">${list}</ul>` : ''}
    </section>`;
}

/* Diagramm: vorher (hohl) und nachher (voll) je Begegnung, Linie durch alle Punkte */
function chart(sessions, pids, key, levels, labelFn) {
  const n = sessions.length, W = 340, H = 170, L = 34, R = 10, T = 10, B = 26;
  const step = n > 1 ? (W - L - R) / (n - 1 + 0.9) : 0;
  const Y = v => T + (H - T - B) * (1 - (v - 1) / (levels - 1));
  let g = '', lines = '', any = false;
  for (let v = 1; v <= levels; v++) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 6}" y="${Y(v) + 4}" class="ylab">${labelFn(v)}</text>`;
  const shown = new Set();
  sessions.forEach((s, i) => {
    if (n > 8 && i % Math.ceil(n / 6) && i !== n - 1) return;
    const x = n > 1 ? L + step * (i + 0.45) : (L + W - R) / 2;
    if (!shown.has(x)) g += `<text x="${x}" y="${H - 6}" class="xlab">${fmtShort(s.ts)}</text>`;
    shown.add(x);
  });
  pids.forEach((pid, k) => {
    const off = (k - (pids.length - 1) / 2) * 4;  // leichte Verschiebung, damit sich Punkte nicht verdecken
    const pts = [];
    sessions.forEach((s, i) => {
      if (!s.people.includes(pid)) return;
      const b = s.before[pid] || {}, a = s.after[pid] || {};
      const vb = key === 'w' ? wVal(b.w) : b.c, va = key === 'w' ? wVal(a.w) : a.c;
      if (vb) pts.push({ i, x: -0.22, v: vb, after: false });
      if (va) pts.push({ i, x: 0.22, v: va, after: true });
    });
    if (!pts.length) return;
    any = true;
    const X = p => (n > 1 ? L + step * (p.i + 0.45) : (L + W - R) / 2) + p.x * Math.max(step, 60) + off;
    const col = pcol(pid);
    lines += `<polyline points="${pts.map(p => `${X(p).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" opacity=".55"/>`
      + pts.map(p => `<circle cx="${X(p)}" cy="${Y(p.v)}" r="5" fill="${p.after ? col : '#FFF'}" stroke="${col}" stroke-width="2"/>`).join('');
  });
  if (!any) return `<p class="hint">${T('Noch keine Werte.', 'No values yet.')}</p>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}${lines}</svg>`;
}

function viewVerlauf() {
  const done = [...state.sessions].filter(s => s.done || Object.keys(s.before).length).sort((a, b) => a.ts - b.ts);
  const withData = state.people.filter(p => done.some(s => s.people.includes(p.id)));
  const latest = done[done.length - 1];
  let sel = (Array.isArray(state.filter) ? state.filter : []).filter(id => person(id));
  if (!Array.isArray(state.filter)) sel = latest ? [...latest.people] : withData.slice(0, 1).map(p => p.id);
  const chips = state.people.map(p => `<button class="pchip small${sel.includes(p.id) ? ' on' : ''}" data-filter="${p.id}" style="--pc:${pcol(p.id)}">${esc(p.name)}</button>`).join('');
  const mine = done.filter(s => s.people.some(id => sel.includes(id)));
  const charts = sel.length && mine.length ? `
    <section class="chartbox"><h3>${T('Inneres Wetter', 'Inner weather')}</h3>${chart(mine, sel, 'w', 6, v => wIcon(WEATHER[6 - v][0]))}</section>
    <section class="chartbox"><h3>${T('Verbundenheit', 'Connection')}</h3>${chart(mine, sel, 'c', 5, v => String(v))}
      <p class="legend">1 = ${connL(1)}, 5 = ${connL(5)}</p></section>
    <p class="legend"><span class="lg hollow"></span> ${T('vorher', 'before')} <span class="lg full"></span> ${T('nachher', 'after')}${sel.length > 1 ? sel.map(id => ` <span class="lgname" style="--pc:${pcol(id)}">${esc(pname(id))}</span>`).join('') : ''}</p>`
    : `<p class="empty">${sel.length ? T('Hier erscheint der Verlauf, sobald ihr eine Begegnung mit Check-in gemacht habt.', 'Your history appears here once you have had an encounter with a check-in.') : T('Tippt oben einen oder mehrere Namen an.', 'Tap one or more names above.')}</p>`;
  const notes = [...state.notes].sort((a, b) => b.ts - a.ts);
  const list = notes.map(n => {
    const c = byId[n.card]; if (!c) return '';
    return `<li style="${vars(c.stage)}"><div class="note-head"><a href="#card/${c.id}"><i></i>${esc(cardRef(c))}</a>
      <span>${fmtDateTime(n.ts)}</span></div><p>${esc(n.text)}</p>
      <div class="note-foot"><button class="link" data-del="${n.ts}">${T('löschen', 'delete')}</button></div></li>`;
  }).join('');
  const sess = [...done].reverse().map(s => `<li><div class="note-head"><span>${fmtDateTime(s.ts)} · ${s.people.map(pname).map(esc).join(' & ')}</span>
      <button class="link" data-delsess="${s.ts}">${T('löschen', 'delete')}</button></div>
      <div class="scards">${s.cards.map(id => byId[id]).filter(Boolean).map(c => `<a href="#card/${c.id}" style="${vars(c.stage)}"><i></i>${esc(Lc(c).title)}</a>`).join('')}</div>
      ${s.people.map(pid => moodLine(s, pid)).join('')}</li>`).join('');
  const people = state.people.map(p => `<li><input value="${esc(p.name)}" data-rename="${p.id}" maxlength="24" aria-label="Name">
      <button class="link" data-delperson="${p.id}">${T('entfernen', 'remove')}</button></li>`).join('');
  const any = notes.length || state.sessions.length;
  return `<h1 class="page">${T('Verlauf', 'History')}</h1>
    ${state.people.length ? `<div class="pchips">${chips}</div>` : ''}
    ${charts}
    ${any ? `<button class="btn" data-act="export">${T('Tagebuch kopieren', 'Copy journal')}</button>
      <p class="hint" id="export-msg">${T('Kopiert alles als Text in die Zwischenablage, mit Namen und Karten.', 'Copies everything as text to the clipboard, with names and cards.')}</p>` : ''}
    ${sess ? `<h2 class="sub">${T('Begegnungen', 'Encounters')}</h2><ul class="note-list sessions">${sess}</ul>` : ''}
    ${list ? `<h2 class="sub">${T('Tagebuch: Einträge zu Karten', 'Journal: entries on cards')}</h2><ul class="note-list all">${list}</ul>` : ''}
    ${people ? `<h2 class="sub">${T('Namen', 'Names')}</h2><ul class="plist">${people}</ul><p class="hint">${T('Antippen zum Umbenennen.', 'Tap to rename.')}</p>` : ''}
    <p class="hint">${T('Alles wird nur auf diesem Gerät gespeichert (im Browser), nichts wird hochgeladen.', 'Everything is stored only on this device (in the browser), nothing is uploaded.')}</p>
    ${any ? `<button class="btn ghost danger" data-act="delnotes">${T('Tagebuch und Begegnungen löschen', 'Delete journal and encounters')}</button>` : ''}
    ${any || Object.keys(state.used).length ? `<button class="btn ghost danger" data-act="reset">${T('Alles zurücksetzen', 'Reset everything')}</button>` : ''}`;
}

/* ---------- Export ---------- */
function sessionText(s) {
  const cards = s.cards.map(id => cardRef(byId[id])).join(', ');
  const rows = s.people.map(pid => {
    const b = s.before[pid] || {}, a = s.after[pid] || {};
    return `${pname(pid)}: ${T('Wetter', 'weather')} ${b.w ? wN(b.w) : '–'} → ${a.w ? wN(a.w) : '–'}` + (s.people.length > 1 ? `, ${T('verbunden', 'connected')} ${b.c ? connL(b.c) : '–'} → ${a.c ? connL(a.c) : '–'}` : '');
  }).join('\n');
  return `[${T('Begegnung', 'Encounter')}] ${fmtDateTime(s.ts)} · ${s.people.map(pname).join(' & ')}\n${T('Karten', 'Cards')}: ${cards || '–'}\n${rows}`;
}
function exportText(onlySession) {
  const notes = state.notes.filter(n => !onlySession || n.session === onlySession.ts);
  const sess = onlySession ? [onlySession] : state.sessions;
  const items = [
    ...notes.map(n => ({ ts: n.ts, text: `[${cardRef(byId[n.card])}] ${fmtDateTime(n.ts)}\n${n.text}` })),
    ...sess.map(s => ({ ts: s.ts, text: sessionText(s) })),
  ].sort((a, b) => a.ts - b.ts);
  return `${T('Begegnung · Tagebuch', 'Begegnung · Journal')} (Export ${new Date().toLocaleString(LOC())})\n\n` + items.map(i => i.text).join('\n\n');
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
function doExport(btn, text) {
  const label = btn.textContent;
  copyText(text).then(ok => {
    const msg = document.getElementById('export-msg');
    if (ok) { btn.textContent = T('✓ Kopiert', '✓ Copied'); msg.textContent = T('Jetzt einfach im Chat einfügen.', 'Now simply paste it into the chat.'); }
    else { msg.innerHTML = T('Kopieren ging nicht automatisch. Markiere den Text und kopiere ihn.', 'Copying did not work automatically. Select the text and copy it.') + '<textarea class="exportbox" rows="8" readonly></textarea>'; msg.querySelector('textarea').value = text; }
    setTimeout(() => { if (btn.isConnected) btn.textContent = label; }, 2500);
  });
}

/* ---------- Feste Texte (Kopfzeile, Tabs, Installation) ---------- */
function applyStatic() {
  document.documentElement.lang = LANG();
  const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
  set('.tab[data-go=start] .tl', T('Start', 'Start'));
  set('.tab[data-go=overview] .tl', T('Karten', 'Cards'));
  set('.tab[data-go=verlauf] .tl', T('Verlauf', 'History'));
  set('.install-text b', T('Als App installieren', 'Install as an app'));
  const lb = document.getElementById('langbtn');
  if (lb) { lb.textContent = LANG() === 'en' ? 'DE' : 'EN'; lb.setAttribute('aria-label', T('Switch to English', 'Auf Deutsch umschalten')); }
  if (typeof installText === 'function') installText();
}

/* ---------- Router ---------- */
function go(h) { if (location.hash.slice(1) === h) render(); else location.hash = h; }
function render(keepScroll) {
  const h = location.hash.slice(1) || 'start';
  const [name, arg] = h.split('/');
  const id = arg ? decodeURIComponent(arg) : '';
  document.getElementById('view').innerHTML = name === 'overview' ? viewOverview()
    : name === 'verlauf' || name === 'notes' ? viewVerlauf()
    : name === 'card' ? viewCard(id)
    : viewStart();
  const tab = name === 'card' ? 'overview' : (['overview', 'verlauf'].includes(name) ? name : name === 'notes' ? 'verlauf' : 'start');
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.go === tab));
  applyStatic();
  document.body.classList.toggle('inflow', tab === 'start' && !!flow());
  if (!keepScroll) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => render());

document.addEventListener('submit', e => {
  if (e.target.dataset.form !== 'addp') return;
  e.preventDefault();
  const name = document.getElementById('newname').value.trim();
  if (!name) return;
  const id = 'p' + Date.now().toString(36);
  state.people.push({ id, name });
  state.flow.pick.push(id);
  save(); render();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.rename) {
    const p = person(t.dataset.rename); const v = t.value.trim();
    if (p && v) { p.name = v; save(); render(); }
  }
});

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  const d = t.dataset;
  if (t.id === 'langbtn') { state.lang = LANG() === 'en' ? 'de' : 'en'; save(); render(true); return; }
  if (d.go) { go(d.go); return; }
  if (d.timer) {
    if (d.timer === 'start') { if (timer.left === timer.total) bell(1); else audio(); timer.between = false; timer.endAt = Date.now() + timer.left; timer.running = true; }
    else if (d.timer === 'pause') { timer.left = timer.endAt - Date.now(); timer.running = false; }
    else { timer.left = timer.total; timer.done = false; timer.round = 0; timer.between = false; }
    render(true); return;
  }
  if (d.tadj) { timer.total = Math.max(60000, Math.min(60 * 60000, timer.total + (+d.tadj) * 60000)); timer.left = timer.total; timer.done = false; render(true); return; }
  if (d.act === 'startflow') { startFlow(); return; }
  if (d.act === 'resume') { render(); return; }
  if (d.act === 'pause') { state.flow.paused = true; save(); document.body.classList.remove('inflow'); document.getElementById('view').innerHTML = viewHome(); window.scrollTo(0, 0); return; }
  if (d.act === 'discard') {
    const s = cur(); if (s && !s.done && !Object.keys(s.before).length) state.sessions = state.sessions.filter(x => x !== s);
    startFlow(); return;
  }
  if (d.pick) {
    const pk = state.flow.pick; const i = pk.indexOf(d.pick);
    if (i >= 0) pk.splice(i, 1); else pk.push(d.pick);
    save(); render(); return;
  }
  if (d.act === 'begin') { beginSession(); return; }
  if (d.mood) {
    const [phase, k, v] = d.mood.split('|');
    const s = cur(); const pid = s.people[flow().p];
    const a = s[phase][pid] = s[phase][pid] || {};
    a[k] = k === 'c' ? +v : v;
    save();
    t.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === t));
    moodAnswered(phase); return;
  }
  if (d.act === 'skipmood') { nextMood(flow().step === 'in' ? 'before' : 'after'); return; }
  if (d.plan) { choosePlan(+d.plan); return; }
  if (d.act === 'swap') { const s = cur(); const i = flow().i; s.cards[i] = drawSlot(s.plan[i], s.cards[i]); save(); render(); return; }
  if (d.act === 'nextcard') { finishCard(); return; }
  if (d.act === 'prevcard') { setStep('card', { i: flow().i - 1 }); return; }
  if (d.act === 'finish') { state.flow = null; save(); go('verlauf'); return; }
  if (d.act === 'exportone') { doExport(t, exportText(cur())); return; }
  if (d.act === 'export') { doExport(t, exportText()); return; }
  if (d.filter) {
    const cur0 = Array.isArray(state.filter) ? state.filter.filter(id => person(id)) : (() => { const dn = state.sessions.filter(s => s.done || Object.keys(s.before).length).sort((a, b) => a.ts - b.ts); const l = dn[dn.length - 1]; return l ? [...l.people] : []; })();
    const i = cur0.indexOf(d.filter); if (i >= 0) cur0.splice(i, 1); else cur0.push(d.filter);
    state.filter = cur0; save(); render(true); return;
  }
  if (d.used) {
    if (state.used[d.used]) delete state.used[d.used]; else state.used[d.used] = Date.now();
    save(); render(); return;
  }
  if (d.addnote) {
    const ta = document.getElementById('note'); const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    const s = flow() && cur();
    const n = { card: d.addnote, ts: Date.now(), text };
    if (s && (location.hash.slice(1) || 'start') === 'start') n.session = s.ts;
    state.notes.push(n);
    if (!state.used[d.addnote]) state.used[d.addnote] = Date.now();
    save(); render(); return;
  }
  if (d.del) {
    if (confirm(T('Diesen Eintrag löschen?', 'Delete this entry?'))) { state.notes = state.notes.filter(n => String(n.ts) !== d.del); save(); render(); }
    return;
  }
  if (d.delsess) {
    if (confirm(T('Diese Begegnung (Check-in und Check-out) löschen? Tagebuch-Einträge bleiben erhalten.', 'Delete this encounter (check-in and check-out)? Journal entries are kept.'))) {
      state.sessions = state.sessions.filter(x => String(x.ts) !== d.delsess);
      if (state.flow && String(state.flow.ts) === d.delsess) state.flow = null;
      save(); render();
    }
    return;
  }
  if (d.delperson) {
    const used = state.sessions.some(s => s.people.includes(d.delperson));
    if (confirm(used ? T('Diesen Namen und seine Begegnungen entfernen?', 'Remove this name and its encounters?') : T('Diesen Namen entfernen?', 'Remove this name?'))) {
      state.people = state.people.filter(p => p.id !== d.delperson);
      state.sessions = state.sessions.filter(s => !s.people.includes(d.delperson));
      state.lastPair = state.lastPair.filter(x => x !== d.delperson);
      if (state.flow && state.flow.pick) state.flow.pick = state.flow.pick.filter(x => x !== d.delperson);
      if (state.flow && state.flow.ts && !cur()) state.flow = null;
      save(); render();
    }
    return;
  }
  if (d.act === 'delnotes') {
    if (confirm(T('Tagebuch und alle Begegnungen löschen? Namen und genutzte Karten bleiben.', 'Delete the journal and all encounters? Names and used cards are kept.'))) {
      state.notes = []; state.sessions = []; state.flow = null; save(); render();
    }
    return;
  }
  if (d.act === 'reset') {
    if (confirm(T('Wirklich alles auf diesem Gerät löschen: Namen, Tagebuch, Begegnungen und genutzte Karten?', 'Really delete everything on this device: names, journal, encounters and used cards?'))) {
      const lang = state.lang; state = blank(); state.lang = lang; save(); render();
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

function installText() {
  if (!how) return;
  const share = '<svg class="share" viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
  if (deferred && !isIOS) how.textContent = T('Dann öffnet sich „Begegnung“ wie eine eigene App, auch ohne Internet.', '“Begegnung” then opens like its own app, even offline.');
  else if (isIOS) how.innerHTML = T(`Tippe in Safari unten auf <b>Teilen</b> ${share} und dann auf <b>„Zum Home-Bildschirm“</b>.`, `In Safari, tap <b>Share</b> ${share} at the bottom and then <b>“Add to Home Screen”</b>.`);
  else how.innerHTML = T('Öffne das Browser-Menü (⋮) und wähle <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.', 'Open the browser menu (⋮) and choose <b>“Install app”</b> or <b>“Add to Home screen”</b>.');
  if (ibtn) ibtn.textContent = T('Installieren', 'Install');
}
if (!standalone && !dismissed()) { installText(); box.hidden = false; }
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferred = e;
  if (!standalone && !dismissed() && !isIOS) {
    installText();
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
