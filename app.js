import * as C from './core.js';
import * as Net from './net.js';
import { ic, CHEV, WA, moonDay, sky, spread } from './draw.js';

const { PAGES, PRAY, pl, fmt, clamp } = C, A = C.actions;
const $ = s => document.querySelector(s), root = $('#root');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const initial = n => esc(([...String(n)][0] || '?').toUpperCase());
const KEY = 'r2r.v1', ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ABC[x % 36]).join('');
/* ?day=39 previews another day, on a developer's own computer only. */
const localDay = () => { const t = location.hostname === 'localhost' && new URLSearchParams(location.search).get('day'); return t ? +t : C.dayNow(); };

/* ---------- saved state ---------- */
let S, storing = true, saved = '', stored = '';      // saved: what S was at the last save; stored: the text on the phone
const ui = { tab: 'today', ob: 0, sheet: null, tmp: 0, pick: 0, ask: null, join: '', bad: '', glow: null, step: null, cname: '', busy: false, ptext: '', toPosts: false };
const HEART = '<svg class="hrt" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S3.8 15.4 3.8 9.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.2 2.2c0 6-8.2 10.9-8.2 10.9z"/></svg>';
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/* Anything read from storage or a link is rebuilt field by field, so a damaged copy can't break the app. */
function clean(x) {
  if (!x || x.v !== 1 || typeof x !== 'object') return null;
  const f = C.fresh(localDay()), int = (v, d, a, b) => Number.isFinite(+v) && v !== null ? clamp(Math.round(+v), a, b) : d;
  const days = (o, max) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => /^\d{1,4}$/.test(k) && +v > 0).map(([k, v]) => [k, Math.min(max, Math.round(+v))]));
  return { ...f, id: /^[a-z0-9]{16}$/.test(x.id) ? x.id : '', key: /^[a-z0-9]{32}$/.test(x.key) ? x.key : '', code: ID.test(x.code) ? x.code : '', cur: ID.test(x.cur) ? x.cur : '',
    circles: (Array.isArray(x.circles) ? x.circles : []).filter(c => c && ID.test(c.id)).slice(0, 8).map(c => ({ id: c.id, name: readName(c.name || ''), code: ID.test(c.code) ? c.code : '' })),
    name: readName(x.name || ''), started: !!x.started, tour: ['all', 'circle'].includes(x.tour) ? x.tour : '', joined: int(x.joined, f.day, 0, 5000), rs: int(x.rs, f.day, 0, 5000), from: int(x.from, 0, 0, PAGES - 1),
    log: days(x.log, PAGES), off: days(x.off, 1), base: int(x.base, 10, 1, 40), fri: x.fri ? 2 : 0, pray: f.pray.map((v, i) => Array.isArray(x.pray) ? (x.pray[i] ? 1 : 0) : v),
    times: f.times.map((v, i) => /^\d\d:\d\d$/.test(x.times?.[i]) ? x.times[i] : v), pages: x.pages !== false, ram: int(x.ram, 59, 58, 61), settledOn: x.settledOn ?? null,
    keep: x.keep && x.keep.n > 0 ? { day: +x.keep.day, n: int(x.keep.n, 10, 1, PAGES) } : null, was: x.was ? { base: int(x.was.base, 10, 1, 40), fri: x.was.fri ? 2 : 0 } : null, ready: !!x.ready, done: int(x.done, 0, 0, 999) };
}
function readName(v) { return String(v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24); }
function adoptState(x) { S = x; if (!S.id || !S.key) { S.id = rand(16); S.key = rand(32); } C.bind(S); C.tick(localDay()); }
function load() { let x = null; saved = ''; try { saved = stored = localStorage.getItem(KEY) || ''; x = clean(JSON.parse(saved)); } catch {} adoptState(x || C.fresh(localDay())); }
/* Writes only real changes, so a second tab left open never puts an old copy back. */
function save() { const now = JSON.stringify(S); if (now === saved) return; try { localStorage.setItem(KEY, now); saved = stored = now; storing = true; } catch { storing = false; } }

/* ---------- links ---------- */
const home = () => location.origin + location.pathname.replace(/index\.html$/, '');
const inviteLink = c => `${home()}#join-${c.code}`;
/* In a circle, or on the way into one. */
const inCircle = () => !!(S.code || S.circles.length);
const shown = () => Net.circle(S) || S.circles.find(c => c.id === S.cur) || S.circles[0] || { name: '', code: '' };
const pack = () => { const { day, ...x } = S; return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const privateLink = () => `${home()}#me-${pack()}`;
function unpack(t) {
  try { const x = clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))); return x && x.id && x.key ? x : null; } catch { return null; }
}
function readLink(t) { const m = /#(join|me)-([A-Za-z0-9_-]+)\s*$/.exec(String(t).trim()); return !m ? null : m[1] === 'join' ? { code: m[2].slice(0, 64) } : { me: unpack(m[2]) }; }
function fromHash() {
  const l = location.hash.length > 1 && readLink(location.hash); if (!l) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (l.code) {
    if (!S.started) { S.code = l.code; ui.ob = 0; }
    else { const known = S.circles.find(c => c.code === l.code), alone = !inCircle(); ui.tab = 'circle'; ui.sheet = null; Net.clearFail();
      /* A link to a circle you are in opens it. Any other joins it too: your other circles stay. */
      if (known) S.cur = known.id; else if (S.code !== l.code) { if (alone) { Net.reset(); S.tour = S.tour || 'circle'; } S.code = l.code; } }
  } else if (!l.me) toast('That reading link is incomplete. Copy it again and reopen it.');
  else if (!S.started) restore(l.me);
  else if (l.me.id !== S.id || JSON.stringify(l.me.log) !== JSON.stringify(S.log)) ask('Use the reading from this link?', `It is on page ${pageIn(l.me)}. It replaces what is on this phone, which is on page ${pageIn(S)}.`, 'Use the link', () => restore(l.me));
}
const pageIn = x => { const d = x.day; C.bind(x); x.day = S.day; const p = Math.min(PAGES, C.pos() + 1); x.day = d; C.bind(S); return p; };
function restore(x) { adoptState({ ...x, started: true, tour: '' }); Net.adopt(); ui.tab = 'today'; ui.glow = null; toast('Your reading is back'); }
const ask = (title, text, yes, act) => { ui.ask = { title, text, yes, act }; ui.sheet = 'ask'; };

/* ---------- today ---------- */
const list = l => l.length === 1 ? l[0] : l.length === 2 ? `${l[0]} and ${l[1]}` : `${l[0]}, ${l[1]} and ${pl(l.length - 2, 'other')}`;
const range = (a, b) => a === b ? `page ${a}` : `pages ${a} to ${b}`, cap = s => s[0].toUpperCase() + s.slice(1);
function skyHead() {
  const h = C.hij(S.day), full = C.pos() >= PAGES, off = S.off[S.day] && !C.today();
  const glow = full ? 1 : off || C.waiting() ? .4 : .4 + .6 * Math.min(1, C.today() / Math.max(1, C.portion())), shown = ui.glow ?? glow;
  ui.glow = glow;
  const t = S.day < S.ram ? `${pl(S.ram - S.day, 'night')} to Ramadhan` : C.inRam() ? `Day ${S.day - S.ram + 1} of Ramadhan` : 'Reading after Ramadhan';
  return `<div class="sky">${sky(h.d, shown)}<div class="say"><h1>${t}</h1><p>${fmt(S.day)}, ${h.d} ${esc(h.m)}</p></div></div>`;
}
function Today() {
  const c = Net.circle(S), tell = `<button class="btn" data-a="open" data-v="share">${WA}${inCircle() ? 'Tell the circle' : 'Share on WhatsApp'}</button>`;
  const reading = !C.waiting() && C.pos() < PAGES && !(S.off[S.day] && !C.today()) && !comingBack();
  return `<div class="scr">${skyHead()}<div class="in">${C.waiting() ? Waiting() : C.pos() >= PAGES ? Finished(c, tell) : S.off[S.day] && !C.today() ? DayOff() : comingBack() ? WelcomeBack() : Reading(c, tell)}${reading ? '' : card()}</div></div>`;
}
/* The newest message from a friend, so it is seen without visiting the circle. */
function card() {
  const p = Net.latest(S); if (!p) return '';
  return `<button class="linkrow post-card" data-a="seepost" data-v="${esc(p.circle)}"><span class="faces" aria-hidden="true"><i>${initial(p.name)}</i></span><span><b>${esc(p.name)}</b>${S.circles.length > 1 && p.cname ? `<span class="small mute"> in ${esc(p.cname)}</span>` : ''}<span class="clamp">${esc(p.text)}</span></span>${CHEV}</button>`;
}
/* Once someone has chosen a pace, a single missed day doesn't ask again. */
const comingBack = () => C.missedRun() > (S.settledOn === null ? 0 : 1) && !C.today() && S.settledOn !== S.day && C.late(C.finish());
const Waiting = () => `<div><h2 class="b">Your next khatmah begins ${fmt(S.rs)}</h2><p style="margin-top:8px">It starts from page 1, with ${C.planText()}.</p></div><button class="btn s" data-a="open" data-v="plan">Change the plan</button>`;
const Finished = (c, tell) => `<div><h2 class="b">Alhamdulillah, you finished the Quran</h2><p style="margin-top:8px">May Allah accept it from you${c ? ' and your circle' : ''}.</p></div>${tell}
  <div class="note">${S.day < S.ram ? `<h3>Ready for 1 juz a day</h3><p style="margin-top:6px">In Ramadhan, 4 pages after each prayer makes a full juz.</p>${S.ready ? `<p style="margin-top:12px;font-weight:500">Your Ramadhan khatmah starts ${fmt(S.ram)}, 20 pages a day.</p>` : '<button class="btn" data-a="ready">Plan 20 pages a day</button>'}<button class="btn q" data-a="again">Begin again now instead</button>`
    : '<h3>Begin again</h3><p style="margin-top:6px">Start a new khatmah from page 1, at 20 pages a day. You can change the plan any time.</p><button class="btn" data-a="again">Begin a new khatmah</button>'}</div>
  ${C.today() ? '<button class="btn q" data-a="stop">Change the page I stopped at</button>' : ''}`;
function DayOff() {
  let e = S.day; while (S.off[e]) e++;
  return `<div><h2 class="b">You're on a day off</h2><p style="margin-top:8px">Your place is kept at page ${C.before() + 1}. Reading starts again on ${fmt(e)}.</p></div><div class="stack"><button class="btn s" data-a="stop">I read something today</button><button class="btn q" data-a="endoff">End my days off now</button></div>`;
}
function WelcomeBack() {
  const n = C.need(), f = C.finish(n, 0), fin = C.finish();
  return `<div><h2 class="b">Welcome back. You're on page ${C.before() + 1}.</h2><p style="margin-top:8px">No pages are waiting to be made up. Choose how you'd like to go on from here.</p></div><div class="stack">
  ${n > 40 ? '' : `<button class="opt" data-a="goon" data-v="${n}"><b>Read ${n} pages a day</b><span class="mute">Finish ${fmt(f)}, ${C.when(f)}</span></button>`}<button class="opt" data-a="goon" data-v="0"><b>Stay with ${pl(S.base, 'page')} a day</b><span class="mute">Finish ${fmt(fin)}, ${C.when(fin)}</span></button></div>`;
}
function Reading(c, tell) {
  const por = C.portion(), got = C.today(), a = C.before() + 1, b = C.before() + Math.max(por, got), done = got >= por, fin = C.finish(), left = por - got;
  let end = 0;
  const slots = C.split(por).map(s => {
    const f = C.before() + end + 1, l = f + s.n - 1; end += s.n;
    const part = clamp((got - end + s.n) / s.n, 0, 1), name = s.p < 0 ? 'Any time' : PRAY[s.p];
    return `<button class="slot" data-a="slot" data-v="${end}" data-n="${s.n}" aria-pressed="${got >= end}" aria-label="${name}, ${range(f, l)}">${spread(clamp(part * 2, 0, 1), clamp(part * 2 - 1, 0, 1))}<b>${name}</b><span>${f === l ? f : `${f}–${l}`}</span></button>`;
  }).join('');
  const s1 = C.surah(a), s2 = C.surah(b), j1 = C.juzOf(a), j2 = C.juzOf(b), fr = Net.friends(S), friends = fr.length;
  return `<div><h2 class="b">${done ? `${cap(range(a, b))} done` : `Read ${range(a, b)}`}</h2><p class="mute" style="margin-top:6px">${esc(s1)}${s1 !== s2 ? ` to ${esc(s2)}` : ''}, juz ${j1}${j1 === j2 ? '' : `${j2 - j1 > 1 ? ' to' : ' and'} ${j2}`}</p><div class="slots">${slots}</div></div>
  <div class="stack">${done ? tell : `<button class="btn" data-a="all">I've read ${got ? `the other ${left > 1 ? `${left} pages` : 'page'}` : por > 1 ? `all ${por} pages` : 'my page'}</button>`}<button class="btn q" data-a="stop">${done ? 'Change the page I stopped at' : 'I stopped at a different page'}</button></div>
  ${c && c.duas.length ? `<p class="note love">${HEART}<span>${esc(list(c.duas))} sent you ${c.duas.length > 1 ? 'hearts' : 'a heart'} for today's reading.</span></p>` : ''}
  ${card()}<div>${c ? `<button class="linkrow" data-a="tab" data-v="circle">${friends ? `<span class="faces" aria-hidden="true">${fr.slice(0, 4).map(h => `<i>${initial(h.name)}</i>`).join('')}</span>` : ''}<span>${friends ? `${pl(friends, 'friend')} read today` : S.circles.length > 1 ? 'See your circles' : 'See your circle'}</span>${CHEV}</button>` : ''}
  <button class="linkrow" data-a="tab" data-v="journey"><span>You finish on ${fmt(fin)}, ${C.when(fin)}, insyāAllāh</span>${CHEV}</button></div>`;
}

/* ---------- journey ---------- */
function Journey() {
  const shown = C.months().filter((m, k) => k < 2 || m.a <= S.day);
  const cal = shown.map(({ m, a, n }) => {
    let c = '<span></span>'.repeat(C.weekday(a));
    for (let i = a; i < a + n; i++) {
      const early = i < S.joined && !S.log[i], st = S.log[i] ? 'read' : S.off[i] ? 'off' : i < S.day && !early ? 'open' : 'next', d = i - a + 1;
      const lab = st === 'read' ? `read ${pl(S.log[i], 'page')}` : st === 'off' ? 'day off' : st === 'open' ? 'nothing logged' : i === S.day ? 'today' : early ? 'before you began' : 'still to come';
      c += `<button class="day${i === S.day ? ' now' : ''}" data-a="day" data-v="${i}" ${i > S.day || early ? 'disabled' : ''} aria-label="${d} ${esc(m)}, ${fmt(i)}, ${lab}">${moonDay(d, st)}${d}</button>`;
    }
    return `<section data-m="${a}"><h2 style="font-size:20px">${esc(m)}</h2><p class="small mute" style="margin:2px 0 12px">${fmt(a)} to ${fmt(a + n - 1)}</p><div class="week">${C.WD.map(w => `<span>${w}</span>`).join('')}${c}</div></section>`;
  }).join('');
  const p = C.waiting() ? 0 : C.pos(), read = Object.keys(S.log).filter(i => +i >= S.rs).length, fin = C.finish();
  let j = '';
  for (let n = 1; n <= 30; n++) {
    const s = C.juzStart(n), f = clamp((p - s + 1) / (C.juzStart(n + 1) - s), 0, 1);
    j += `<div aria-label="Juz ${n}, ${Math.round(f * 100)}% read" role="img">${spread(clamp(f * 2, 0, 1), clamp(f * 2 - 1, 0, 1))}${n}</div>`;
  }
  return `<div class="scr"><div class="in top"><div><h1>${S.day < S.ram ? 'Two moons to Ramadhan' : 'Your journey'}</h1><p style="margin-top:8px">${p ? `You've reached page ${p} of ${PAGES}${read ? `, with ${pl(read, 'day')} of reading` : ''}.` : 'Your first moon is waiting.'} ${p >= PAGES ? 'Your khatmah is complete.' : `You finish on ${fmt(fin)}, ${C.when(fin)}.`}${S.done ? ` ${pl(S.done, 'khatmah')} finished before this one.` : ''}</p></div>
  <div class="key"><span>${moonDay(11, 'read')}Read</span><span>${moonDay(11, 'open')}Nothing logged</span><span>${moonDay(11, 'off')}Day off</span></div>${cal}
  <p class="small mute">Read on a day but forgot to log it? Tap its moon.</p>
  <section><h2 style="font-size:20px">The 30 juz</h2><p class="small mute" style="margin-top:2px">Each book is one juz. Half a juz fills one leaf, from the right.</p><div class="juz">${j}</div></section></div></div>`;
}

/* ---------- circle ---------- */
const TROUBLE = { key: 'The circle does not recognise this phone. Open your own saved reading link, or ask the organiser for help.' };
const FAILED = { code: 'That invite link no longer works. Ask whoever sent it for the new one.', full: 'That circle is full, so the link could not add you. Ask whoever sent it to make room.', many: 'You are in 5 circles, the most one person can be in. Leave one to join another.' };
const joinBox = () => `<label for="jl">Paste your invite link<input id="jl" type="text" autocomplete="off" autocapitalize="none" value="${esc(ui.join)}" placeholder="https://"></label>${ui.bad ? `<p role="alert">${esc(ui.bad)}</p>` : ''}<button class="btn" data-a="join">Join the circle</button>`;
const row = (v, t, sub, dis) => `<button class="linkrow" data-a="open" data-v="${v}" ${dis ? 'disabled' : ''}><span>${t}<br><span class="small mute">${sub}</span></span>${CHEV}</button>`;
function Circle() {
  const many = S.circles.length > 1, fail = Net.failed ? `<p class="note" role="alert">${FAILED[Net.failed]}</p>` : '';
  const wrap = x => `<div class="scr"><div class="in top"><h1>${many ? 'Your circles' : 'Your circle'}</h1>${x}</div></div>`;
  if (!Net.on) return wrap('<p>You are reading on your own for now. Your progress is saved on this phone.</p><p class="mute">The shared circle has not been connected yet. The organiser does this once for everyone.</p>');
  if (!inCircle()) return wrap(`${fail}<p>You are reading on your own. Join a circle to see how many of your friends read today.</p>${joinBox()}`);
  if (TROUBLE[Net.status]) return wrap(`<div class="note"><h3>You're not connected</h3><p style="margin-top:6px">${TROUBLE[Net.status]}</p></div>${joinBox()}`);
  const c = Net.circle(S), down = Net.status === 'offline' || Net.status === 'server';
  if (!c) return wrap(down ? '<p>The circle could not be reached. Your reading is saved on this phone and is sent when you are back online.</p><button class="btn s" data-a="sync">Try again</button>' : '<p class="mute" role="status">Finding your circle…</p>');
  const me = (S.log[S.day] || 0) > 0, total = Math.max(c.members, c.here.length + 1), n = c.here.length + (me ? 1 : 0), r = Math.min(25, 360 / total);
  /* Friends who have read are spread around the circle; open seats carry no name. */
  const others = Array(total - 1).fill(null);
  [...c.here].sort((a, b) => a.id < b.id ? -1 : 1).forEach(h => { let k = [...h.id].reduce((t, x) => (t * 31 + x.charCodeAt(0)) >>> 0, 7) % others.length; while (others[k]) k = (k + 1) % others.length; others[k] = h; });
  const seats = [{ t: 'You', on: me }, ...others.map(h => h ? { t: initial(h.name), on: true } : { t: '', on: false })];
  const pic = seats.map((s, k) => {
    const an = Math.PI / 2 + k * 2 * Math.PI / seats.length, x = 175 + 132 * Math.cos(an), y = 150 + 118 * Math.sin(an);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${s.on ? `<circle r="${r}" fill="var(--lit)"/>` : `<circle r="${r - 1}" class="seat"/>`}${s.t && r > 10 ? `<text text-anchor="middle" dy=".34em" font-size="${(r * (k ? .68 : .56)).toFixed(1)}" font-weight="500" fill="${s.on ? '#122C48' : 'var(--ink)'}">${s.t}</text>` : ''}</g>`;
  }).join('');
  const k = Math.floor(c.total / PAGES);
  const pick = many ? `<div class="chips" role="radiogroup" aria-label="Which circle">${S.circles.map(x => `<button class="chip" role="radio" data-a="pickc" data-v="${esc(x.id)}" aria-checked="${x.id === c.id}">${esc(x.name || 'Your circle')}</button>`).join('')}</div>` : c.name ? `<p class="mute" style="margin-top:-8px">${esc(c.name)}</p>` : '';
  const room = S.circles.length < 5, cn = esc(c.name || 'this circle');
  return wrap(`${pick}${fail}${S.code ? '<p class="small mute" role="status">Joining the new circle…</p>' : ''}<svg class="circle" viewBox="0 0 350 300" role="img" aria-label="${n} of ${total} in ${cn} have read today">${pic}<text x="175" y="156" text-anchor="middle" font-size="42" font-weight="500" fill="var(--ink)">${n} of ${total}</text><text x="175" y="182" text-anchor="middle" font-size="15" fill="var(--mute)">read today</text></svg>
  ${down ? `<p class="small mute" role="status">The circle could not be reached. Last updated ${new Date(Net.N.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>` : ''}
  <p>${total === 1 ? 'You are the first one here. Invite your friends to take a seat.' : 'Open seats are for anyone still to read. One page is enough to take yours.'}</p>
  <div class="stack">${total === 1 ? `<button class="btn" data-a="open" data-v="invite">${WA}Invite friends</button><button class="btn q" data-a="open" data-v="write">Write to the circle</button>` : `<button class="btn" data-a="open" data-v="write">Write to the circle</button><button class="btn q" data-a="open" data-v="invite">Invite someone</button>`}</div>
  ${c.here.length ? `<div>${c.here.map(h => { const y = c.mine.includes(h.id); return `<div class="feed"><span class="faces" aria-hidden="true"><i>${initial(h.name)}</i></span><div>${esc(h.name)}<br><span class="small mute">${+h.page ? `On page ${+h.page}` : 'Read today'}</span></div><button class="heart" data-a="react" data-v="${esc(h.id)}" aria-pressed="${y}" aria-label="${y ? 'Heart sent to' : 'Send a heart to'} ${esc(h.name)}">${HEART}</button></div>`; }).join('')}</div>` : ''}
  ${Posts(c)}
  ${c.total ? `<div class="note"><h3>${c.total.toLocaleString('en-US')} ${c.total === 1 ? 'page' : 'pages'} read together</h3><p style="margin-top:6px">${k ? `That is ${pl(k, 'full khatmah')} as a circle, and ${pl(c.total - k * PAGES, 'page')} into the next.` : `${pl(PAGES - c.total, 'more page')} to the circle's first shared khatmah.`}</p></div>` : ''}
  <div>${room ? row('start', 'Start another circle', 'For family, friends or colleagues. Only people you invite can join.') + row('more', 'Join another circle', 'Paste an invite link someone sent you.') : ''}${row('leave', `Leave ${cn}`, many ? 'Your other circles stay as they are.' : 'Removes your name and check-ins from it.')}</div>`);
}

function ago(at) {
  const d = new Date(at), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), g = Math.round((day(new Date()) - day(d)) / 864e5);
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return g <= 0 ? `Today, ${t}` : g === 1 ? `Yesterday, ${t}` : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
const Posts = c => `<section class="stack" id="posts"><h2 style="font-size:20px">Messages</h2>${c.posts.length ? `<div>${c.posts.map(p => `<article class="post"><div class="row"><span class="faces" aria-hidden="true"><i>${initial(p.name)}</i></span><div class="by"><b>${esc(p.name)}</b><br><span class="small mute">${ago(p.at)}</span></div>${p.by === S.id ? `<button class="bar" data-a="unpost" data-v="${esc(p.id)}">Delete</button>` : ''}</div><p class="msg">${esc(p.text)}</p></article>`).join('')}</div>` : '<p class="mute">No messages yet. A few kind words can help someone open their mushaf today.</p>'}</section>`;

/* ---------- you ---------- */
const sw = (a, on, t, sub = '') => `<button class="sw" role="switch" aria-checked="${!!on}" data-a="${a}"><span>${t}${sub ? `<br><span class="small mute">${sub}</span>` : ''}</span><i></i></button>`;
const chips = () => `<div class="chips" role="group" aria-label="Read after">${PRAY.map((p, i) => `<button class="chip" data-a="pray" data-v="${i}" aria-pressed="${!!S.pray[i]}">${p}</button>`).join('')}</div>`;
function splitText() {
  const x = C.split(S.base), lo = x[x.length - 1].n, hi = x[0].n;
  return x[0].p < 0 ? 'Read whenever suits you.' : x.length < 2 ? `${pl(hi, 'page')} after ${PRAY[x[0].p]}.` : `${lo === hi ? pl(hi, 'page') : `${lo} or ${hi} pages`} after each prayer makes ${S.base} a day.`;
}
const SHARE = ['Show my page number', 'When this is off, only your name and that you read today are sent.'];
function You() {
  const shared = Net.on && inCircle();
  return `<div class="scr"><div class="in top"><h1>${esc(S.name || 'You')}</h1>
  ${storing ? '' : '<div class="note"><h3>This browser is not saving</h3><p style="margin-top:6px">Private browsing may be on. Open the app in a normal window to keep your reading.</p></div>'}
  <div class="rows">${row('plan', 'Reading plan', C.planText())}${row('off', 'Take days off', 'For travel, illness or any reason. Nobody is told.', C.pos() >= PAGES || C.waiting())}${row('remind', 'Reminders', 'Add them to your phone calendar.')}${row('name', 'Your name', S.name ? esc(S.name) : 'Not set')}</div>
  <section class="stack"><h3>I read after</h3>${chips()}<p class="small mute">${splitText()}</p></section>
  ${shared ? `<section><h3>What your ${S.circles.length > 1 ? 'circles see' : 'circle sees'}</h3>${sw('pages', S.pages, ...SHARE)}<p class="small mute">Your check-ins are kept in a Google Sheet that the organiser can open. Days off, your plan and your reminders stay on this phone.</p></section>` : ''}
  <section class="stack"><h3>Ramadhan begins</h3>${shared ? `<p>${fmt(S.ram)}</p><p class="small mute">The organiser updates this for everyone after the moon sighting.</p>` : `<div class="chips" role="radiogroup" aria-label="Ramadhan begins">${[59, 60].map(r => `<button class="chip" role="radio" data-a="ram" data-v="${r}" aria-checked="${S.ram === r}">${fmt(r)}</button>`).join('')}</div><p class="small mute">Expected 8 February 2027. Change it once the moon sighting is announced and your plan adjusts.</p>`}</section>
  <section class="stack"><h3>Your mushaf</h3><p class="small mute">604 pages, Madani layout. Page numbers match the printed copy in your hands.</p></section>
  <div><button class="linkrow" data-a="replay"><span>How the app works<br><span class="small mute">See the short tour again.</span></span>${CHEV}</button>${row('install', 'Put it on your home screen', 'It opens like any other app.')}${row('move', 'Save or move my reading', 'A private link that brings it back on any phone.')}</div></div></div>`;
}

/* ---------- plan and welcome ---------- */
const MIN = ic('<path d="M5 12h14"/>'), PLUS = ic('<path d="M5 12h14M12 5v14"/>');
const stepper = (a, v, unit, lo, hi) => `<div class="num"><button class="step" data-a="${a}" data-v="-1" aria-label="Less" ${v <= lo ? 'disabled' : ''}>${MIN}</button><div aria-live="polite"><strong>${v}</strong>${unit}</div><button class="step" data-a="${a}" data-v="1" aria-label="More" ${v >= hi ? 'disabled' : ''}>${PLUS}</button></div>`;
function planEd() {
  const f = C.finish(), late = C.late(f), ff = C.finish(S.base, 2), n = C.need(), fri = !S.fri && !C.late(ff), can = late && (fri || n <= 40);
  const time = `About ${Math.max(5, Math.round(S.base * 1.5 / 5) * 5)} to ${Math.max(10, Math.round(S.base * 2.5 / 5) * 5)} minutes of reading`;
  return `${stepper('base', S.base, S.base === 1 ? 'page a day' : 'pages a day', 1, 40)}<p class="mute small" style="text-align:center">${{ 5: 'A quarter of a juz', 10: 'Half a juz', 20: 'A full juz' }[S.base] || time}</p>
  ${sw('fri', S.fri, '2 more pages on Fridays')}
  <div class="note"><h3>You finish on ${fmt(f)}</h3><p style="margin-top:6px">That is ${C.when(f)}, insyāAllāh.${!late ? '' : fri ? ` Adding 2 pages on Fridays brings it to ${fmt(ff)}.` : n <= 40 ? ` To finish ${S.day < S.ram ? 'before' : 'within'} Ramadhan, read ${n} pages a day.` : ' Keep the pace that suits you.'}</p>${can ? `<button class="btn" data-a="${fri ? 'fri' : 'fit'}">${fri ? 'Add 2 pages on Fridays' : `Use ${n} pages a day`}</button>` : ''}</div>`;
}
function Welcome() {
  const dots = `<div class="row">${ui.ob ? `<button class="x" data-a="ob" data-v="${ui.ob - 1}" aria-label="Back">${ic('<path d="M15 5l-7 7 7 7"/>')}</button>` : ''}<div class="dots" role="img" aria-label="Step ${ui.ob + 1} of 3">${[0, 1, 2].map(i => `<i class="${i <= ui.ob ? 'on' : ''}"></i>`).join('')}</div></div>`;
  let b, cta;
  if (ui.ob === 0) {
    b = `<div class="sky">${sky(4, 1)}<div class="say"><h1>Assalamu&shy;alaikum</h1><p>${S.code ? 'Your friends are reading towards Ramadhan.' : 'The road to Ramadhan starts here.'}</p></div></div><div class="in"><div><h2 class="b">Finish the Quran ${S.code ? 'together ' : ''}before Ramadhan</h2><p style="margin-top:8px">Half a juz a day, about 10 pages. If you miss a day, you pick up again the next.</p></div>
    <label for="nm">${S.code ? 'What should your circle call you?' : 'Your name'}<input id="nm" type="text" autocomplete="given-name" enterkeyhint="next" maxlength="24" value="${esc(S.name)}" placeholder="Your name"></label>
    ${S.code ? '' : `<label for="jl">Invite link or saved reading link<input id="jl" type="text" autocomplete="off" autocapitalize="none" value="${esc(ui.join)}" placeholder="Leave empty to read on your own"></label>`}${ui.bad ? `<p role="alert">${esc(ui.bad)}</p>` : ''}</div>`;
    cta = S.code ? 'Join the circle' : 'Begin';
  }
  if (ui.ob === 1) { b = `<div class="in top" style="gap:18px">${dots}<h1 tabindex="-1">How much each day?</h1>${planEd()}<label for="fp">Start from page<input id="fp" type="number" inputmode="numeric" min="1" max="604" value="${S.from + 1}"></label></div>`; cta = 'Use this plan'; }
  if (ui.ob === 2) {
    b = `<div class="in top">${dots}<div><h1 tabindex="-1">When will you read?</h1><p style="margin-top:8px">A few pages after prayer is easier to keep than one long sitting.</p></div>${chips()}<div class="note"><h3>${splitText()}</h3></div>${S.code && Net.on ? sw('pages', S.pages, ...SHARE) + '<p class="small mute">Check-ins are kept in a Google Sheet that the organiser can open.</p>' : ''}</div>`;
    cta = 'Start reading';
  }
  return `<div class="scr">${b}</div><div class="foot"><button class="btn" data-a="ob" data-v="${ui.ob + 1}">${cta}</button></div>`;
}

/* ---------- messages ---------- */
function shareText() {
  const a = C.before() + 1, b = C.pos();
  if (b >= PAGES) return 'Alhamdulillah, I\'ve finished the Quran 🌙\n\nThank you for reading alongside me. May Allah accept it from all of us.';
  const day = S.day < S.ram ? `Day ${S.day + 1}` : C.inRam() ? `Day ${S.day - S.ram + 1} of Ramadhan` : 'Today';
  return `✅ ${day}, alhamdulillah\n📖 ${S.pages && C.today() ? `${cap(range(a, b))} (${C.surah(b)})` : 'I read today'}${S.day < S.ram ? `\n\n${pl(S.ram - S.day, 'night')} to Ramadhan 🌙` : ''}`;
}
const CHEER = ['Assalamualaikum everyone 🌙 If today was full, one page before sleep still counts.', 'Missed a few days? Just open where you stopped. We\'re glad to have you back.', 'A gentle reminder for today\'s reading 📖 A few pages after each prayer and it\'s done.'];
const inviteText = c => `Assalamualaikum 🌙\n\nJoin ${c.name ? `the ${c.name} reading circle` : 'our reading circle'}. ${S.day < S.ram ? 'We\'re reading half a juz (10 pages) a day to finish the Quran before Ramadhan, insyāAllāh.' : 'We\'re reading the Quran together, a little every day.'} No pressure, no judgement. If you miss a day, just pick up again the next.\n\n${inviteLink(c)}`;
const wa = t => `https://wa.me/?text=${encodeURIComponent(t)}`;
let message = '';
const send = (m, label) => { message = m; return `${label ? `<label for="msg">${label}<textarea id="msg">${esc(m)}</textarea></label>` : ''}<div class="stack"><a class="btn" id="wa" href="${esc(wa(m))}" target="_blank" rel="noopener">${WA}Open in WhatsApp</a><button class="btn q" data-a="copy">Copy message</button></div>`; };

/* ---------- sheets ---------- */
const tmpNote = () => { const n = ui.tmp - C.before(); return n ? `${pl(n, 'page')}, ${esc(C.surah(ui.tmp))}` : 'Nothing read yet today'; };
const steps = l => `<ol class="steps">${l.map(x => `<li>${x}</li>`).join('')}</ol>`;
const SHEETS = {
  stop() { const lo = C.before(), hi = Math.min(PAGES, lo + 60); return ['Which page did you stop at?', `<p class="mute">You began today at page ${lo + 1}.</p>${stepper('tmp', ui.tmp, `<span id="tn">${tmpNote()}</span>`, lo, hi)}<input type="range" id="rg" min="${lo}" max="${hi}" value="${ui.tmp}" aria-label="Last page read"><button class="btn" data-a="savestop">Save</button>`]; },
  share: () => [inCircle() ? 'Tell the circle' : 'Share on WhatsApp', send(shareText(), 'Your message')],
  write() {
    const cn = esc(shown().name || 'the circle');
    return [`Write to ${cn}`, `<p class="mute">Everyone in ${cn} can read it in the app. The organiser can also see it in the sheet.</p><label for="pm">Your message<textarea id="pm" maxlength="1000" placeholder="A few words for the circle">${esc(ui.ptext)}</textarea></label>${ui.bad ? `<p role="alert">${esc(ui.bad)}</p>` : ''}<div class="stack"><button class="btn" data-a="post" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'Posting…' : `Post to ${cn}`}</button><a class="btn q" id="wa" href="${esc(wa(ui.ptext))}" target="_blank" rel="noopener">Send on WhatsApp instead</a></div><section class="stack"><h3>Need a start?</h3><div class="stack" role="group" aria-label="Ready-made messages">${CHEER.map((m, i) => `<button class="opt" data-a="fill" data-v="${i}">${esc(m)}</button>`).join('')}</div></section>`];
  },
  invite() { const c = shown(); return [c.name ? `Invite friends to ${esc(c.name)}` : 'Invite friends', `<p class="mute">Anyone with this link can join, so share it only with people you know.</p>${send(inviteText(c), 'Your message')}`]; },
  start: () => ['Start a new circle', `<p>A circle of your own, for family, friends or colleagues. Only people you send its link to can join.</p><label for="cn">Name of the circle<input id="cn" type="text" maxlength="24" autocomplete="off" enterkeyhint="done" placeholder="For example, Family" value="${esc(ui.cname)}"></label>${ui.bad ? `<p role="alert">${esc(ui.bad)}</p>` : ''}<button class="btn" data-a="start" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'Starting the circle…' : 'Start the circle'}</button><p class="small mute">Each circle sees only its own members. Your reading counts in all your circles.</p>`],
  more: () => ['Join another circle', `<p class="mute">Your other circles stay as they are.</p>${joinBox()}`],
  move() { message = privateLink(); return ['Save or move my reading', `<p>This private link holds your reading up to now. Open it on another phone, or after clearing your browser, to carry on from page ${Math.min(PAGES, C.pos() + 1)}.</p><p class="mute">Keep it to yourself. Anyone who opens it can read and change your progress.</p><div class="stack"><button class="btn" data-a="copy">Copy my private link</button><a class="btn q" href="${esc(wa('My Road to Ramadhan reading, for my own use:\n' + message))}" target="_blank" rel="noopener">Send it to myself on WhatsApp</a></div>`]; },
  plan: () => ['Reading plan', planEd() + '<button class="btn s" data-a="close">Done</button>'],
  name: () => ['Your name', `<label for="rn">${inCircle() ? 'Your circles see this name' : 'Name'}<input id="rn" type="text" autocomplete="given-name" enterkeyhint="done" maxlength="24" value="${esc(S.name)}"></label><button class="btn" data-a="savename">Save</button>`],
  off() {
    const o = { ...S.off }, s = C.today() ? 1 : 0; for (let i = 0; i < ui.tmp; i++) o[S.day + s + i] = 1;
    const n = C.need(o), back = S.day + s + ui.tmp, ok = back < C.end();
    return ['Take days off', `<p>Your place stays at page ${Math.min(PAGES, C.pos() + 1)}. Your circle isn't told.</p>${stepper('tmpoff', ui.tmp, ui.tmp === 1 ? 'day off' : 'days off', 1, 14)}<div class="note"><h3>Back on ${fmt(back)}</h3><p style="margin-top:6px">${!ok ? 'You carry on from your page when you come back.' : n > S.base && n <= 40 ? `Your plan becomes ${n} pages a day after that, which still finishes ${S.day < S.ram ? 'before' : 'within'} Ramadhan. You can change it under Reading plan.` : 'Your daily pages stay the same.'}</p></div><button class="btn" data-a="saveoff">Take ${pl(ui.tmp, 'day')} off</button>`];
  },
  day() {
    const i = ui.pick, h = C.hij(i), what = S.log[i] ? `You logged ${pl(S.log[i], 'page')}.` : S.off[i] ? 'This was a day off.' : 'Nothing logged, and that is fine.';
    return [`${h.d} ${esc(h.m)}`, `<p class="mute">${fmt(i)}. ${what}</p>${stepper('tmpday', ui.tmp, ui.tmp === 1 ? 'page read' : 'pages read', 0, 60)}<button class="btn" data-a="saveday">Save</button>${i >= S.rs ? '<p class="small mute">Changing this moves your current page to match.</p>' : ''}`];
  },
  remind() {
    const on = PRAY.map((p, i) => i).filter(i => S.pray[i]);
    return ['Reminders', on.length ? `<p>One calendar alert after each prayer you read at. The times are starting points for Kuala Lumpur, so change them to suit you.</p><div class="times">${on.map(i => `<label for="t${i}">After ${PRAY[i]}<input type="time" id="t${i}" data-time="${i}" value="${esc(S.times[i])}"></label>`).join('')}</div><button class="btn" data-a="ics">Add to my calendar</button><p class="small mute">This makes a calendar file. Open it to add the alerts. To change the times later, delete the old alerts first.</p>` : '<p>Pick at least one prayer under “I read after”, then come back here.</p>'];
  },
  install() {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), done = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    message = privateLink();
    return ['Put it on your home screen', done ? '<p>It is already on your home screen.</p>' : installer ? '<p>It opens full screen and works without a connection.</p><button class="btn" data-a="install">Add to home screen</button>'
      : apple ? steps(['Copy your private link with the button below.', 'In Safari, tap Share, then Add to Home Screen.', 'Open the new icon. If it asks for your name, paste the link there to bring your reading with you.']) + '<button class="btn" data-a="copy">Copy my private link</button>'
      : steps(['Open your browser\'s menu.', 'Choose Install app, or Add to Home screen.'])];
  },
  leave() { const c = shown(), cn = esc(c.name || 'the circle'), last = S.circles.length < 2; return [`Leave ${cn}?`, `<p>${last ? `Your name and check-ins are deleted from ${cn}.` : `Your name is taken out of ${cn}. Your other circles still see your reading.`} Your own reading stays on this phone.</p><div class="stack"><button class="btn" data-a="leave" ${ui.busy ? 'disabled' : ''}>Leave ${cn}</button><button class="btn q" data-a="close">Stay</button></div>`]; },
  ask: () => [esc(ui.ask.title), `<p>${esc(ui.ask.text)}</p><div class="stack"><button class="btn" data-a="yes">${esc(ui.ask.yes)}</button><button class="btn q" data-a="close">Keep things as they are</button></div>`]
};
function Sheet() {
  const [t, b] = SHEETS[ui.sheet]();
  return `<div class="shade" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="st"><div class="sh"><h2 id="st" tabindex="-1">${t}</h2><button class="x" data-a="close" aria-label="Close">${ic('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>${b}</div>`;
}
/* ---------- first-time tour: one tip per tab, shown on the real screens ---------- */
const TOUR = {
  today: { top: 1, at: ['.slots,.in > .stack'], say: () => [C.split(C.portion())[0]?.p < 0 ? 'Tap the book when you\'ve read your pages' : 'Tap a prayer when you\'ve read its pages', 'Or log the whole day with the big button. If you stopped somewhere else, save that page instead. Even one page counts.'] },
  journey: { top: 1, at: ['.week:has(.now)', '.week'], say: () => ['Each day you read lights a moon', 'If you miss a day, you carry on from the same page. If you read but forgot to log it, tap that day\'s moon.'] },
  circle: { at: ['.circle'], say: () => ['Your seat fills when you read', 'An open seat is someone still to read today. The app never shows who. Send a heart to friends who have read, or write a few words to the circle.'] },
  you: { at: ['.rows'], say: () => ['Make the plan fit your days', 'Change your pages, take days off or set reminders here. Further down, you can save your reading in case you change phones.'] }
};
const tips = () => S.tour === 'circle' ? ['circle'] : Object.keys(TOUR).filter(k => k !== 'circle' || k === ui.step || (Net.on && inCircle() && !TROUBLE[Net.status]));
function touring() {
  if (!S.started || !S.tour || ui.sheet) return null;
  /* Joining later: wait until the circle is really there. */
  if (S.tour === 'circle' && (ui.tab !== 'circle' || TROUBLE[Net.status] || !Net.circle(S))) return null;
  const l = tips(); if (!l.includes(ui.step)) ui.step = l[0];
  return ui.step;
}
function Tip(k) {
  const l = tips(), i = l.indexOf(k), last = i === l.length - 1, [t, b] = TOUR[k].say();
  return `<div class="tour"><svg aria-hidden="true"><path class="dim"/><path class="rim"/></svg><div class="tip" role="dialog" aria-modal="true" aria-labelledby="tt" aria-describedby="tb"><h2 id="tt" tabindex="-1">${t}</h2><p id="tb">${b}</p><div class="row">${l.length > 1 ? `<span class="small mute">${i + 1} of ${l.length}</span>` : ''}${last ? '' : '<button class="skip" data-a="tour" data-v="end">Skip</button>'}<button class="btn" data-a="tour" data-v="next">${!last ? 'Next' : l.length > 1 ? 'Start reading' : 'Got it'}</button></div></div></div>`;
}
/* Scrolls the part being explained clear of the tip, then cuts holes for it and for its tab. */
function place() {
  const tip = $('.tip'), k = ui.step; if (!tip || !k) return;
  const app = $('#app').getBoundingClientRect(), scr = root.querySelector('.scr'), nav = $('.nav').getBoundingClientRect(), gap = 14, W = app.width, H = app.height;
  const sel = TOUR[k].at.find(s => scr.querySelector(s)), box = () => {
    const r = sel ? [...scr.querySelectorAll(sel)].slice(0, k === 'today' ? 99 : 1).map(e => e.getBoundingClientRect()) : []; if (!r.length) return null;
    return { x: Math.min(...r.map(q => q.left)) - app.left, y: Math.min(...r.map(q => q.top)) - app.top, r: Math.max(...r.map(q => q.right)) - app.left, b: Math.max(...r.map(q => q.bottom)) - app.top };
  };
  const top = TOUR[k].top && sel, foot = nav.top - app.top; tip.style.top = top ? 'calc(14px + env(safe-area-inset-top,0px))' : 'auto'; tip.style.bottom = top ? 'auto' : `${H - foot + gap}px`;
  const t = tip.getBoundingClientRect(), a = top ? t.bottom - app.top + gap : gap, z = top ? foot - gap : t.top - app.top - gap;
  let o = box(); if (o) { if (o.b > z) scr.scrollTop += Math.min(o.b - z, Math.max(0, o.y - a)); else if (o.y < a) scr.scrollTop -= a - o.y; o = box(); }
  const hole = (x, y, r, b, c) => `M${x + c} ${y}H${r - c}A${c} ${c} 0 0 1 ${r} ${y + c}V${b - c}A${c} ${c} 0 0 1 ${r - c} ${b}H${x + c}A${c} ${c} 0 0 1 ${x} ${b - c}V${y + c}A${c} ${c} 0 0 1 ${x + c} ${y}Z`;
  const tab = $('.nav [aria-current]').getBoundingClientRect(); let d = hole(tab.left - app.left, tab.top - app.top, tab.right - app.left, tab.bottom - app.top, 14);
  if (o) { const y = Math.max(o.y - 8, top ? a - 6 : 4), b = Math.min(o.b + 8, z + 8); if (b - y > 50) d += hole(Math.max(4, o.x - 8), y, Math.min(W - 4, o.r + 8), b, 20); }
  const [dim, rim] = document.querySelectorAll('.tour path'); dim.setAttribute('d', `M0 0H${W}V${H}H0Z${d}`); rim.setAttribute('d', d);
}
/* Times without a zone, so alerts follow the phone's own clock. */
function calendar() {
  const day = i => C.iso(i).replace(/-/g, ''), last = (S.day < S.ram ? S.ram : Math.max(S.ram, S.day) + 30) - 1, now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = C.split(S.base).filter(x => x.p >= 0).map(({ p, n }) => ['BEGIN:VEVENT', `UID:${rand(12)}-${p}@road-to-ramadhan`, `DTSTAMP:${now}`, `DTSTART:${day(S.day)}T${S.times[p].replace(':', '')}00`, 'DURATION:PT10M',
    `RRULE:FREQ=DAILY;UNTIL=${day(last)}T235900`, `SUMMARY:Read about ${pl(n, 'page')} after ${PRAY[p]}`, `URL:${home()}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Road to Ramadhan', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Road to Ramadhan//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}

/* ---------- render ---------- */
const NAV = [['today', 'Today', '<circle class="f" cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'],
  ['journey', 'Journey', '<path class="f" d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"/>'],
  ['circle', 'Circle', '<circle class="f" cx="12" cy="5" r="2.4"/><circle class="f" cx="19" cy="12" r="2.4"/><circle class="f" cx="12" cy="19" r="2.4"/><circle class="f" cx="5" cy="12" r="2.4"/>'],
  ['you', 'You', '<circle class="f" cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>']];
const nav = () => `<nav class="nav" aria-label="Main">${NAV.map(([k, l, d]) => `<button data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(d)}${l}</button>`).join('')}</nav>`;
const VIEWS = { today: Today, journey: Journey, circle: Circle, you: You };
const sel = el => `[data-a="${el.dataset.a}"]${el.dataset.v != null ? `[data-v="${CSS.escape(el.dataset.v)}"]` : ''}`;
let opener = null, lastTip = null, lastSheet = null, lastView = '', toastT, undoS = null, installer = null, prev;
function render() {
  save();
  const tip = touring(); if (tip) { ui.tab = tip; hideToast(); }
  const view = S.started ? ui.tab : 'ob' + ui.ob, old = root.querySelector('.scr'), y = old && view === lastView ? old.scrollTop : 0, sy = $('.sheet')?.scrollTop || 0;
  const ae = document.activeElement, key = !ae || !root.contains(ae) ? null : ae.id ? '#' + ae.id : ae.dataset.a ? sel(ae) : null, isNew = ui.sheet && ui.sheet !== lastSheet;
  root.innerHTML = `<div class="view ${S.started ? '' : 'ob'}" ${ui.sheet || tip ? 'inert' : ''}>${S.started ? VIEWS[ui.tab]() + nav() : Welcome()}</div>${ui.sheet ? `<div class="${isNew ? 'fresh' : ''}">${Sheet()}</div>` : tip ? `<div class="${tip !== lastTip ? 'fresh' : ''}">${Tip(tip)}</div>` : ''}`;
  const scr = root.querySelector('.scr'); scr.scrollTop = y;
  if (view === 'journey' && view !== lastView && S.day >= 30) { const m = C.months().find(q => S.day < q.a + q.n), el = m && scr.querySelector(`[data-m="${m.a}"]`); if (el) scr.scrollTop = el.offsetTop - 24; }
  if (ui.toPosts && view === 'circle') { const el = scr.querySelector('#posts'); if (el) { scr.scrollTop = el.offsetTop - 16; ui.toPosts = false; } }
  if ($('.sheet') && !isNew) $('.sheet').scrollTop = sy;
  if (tip) place();
  const lit = $('#lit'); if (lit && S.started) requestAnimationFrame(() => requestAnimationFrame(() => { lit.style.opacity = ui.glow; }));
  const go = isNew ? $('#st') : tip && tip !== lastTip ? $('#tt') : lastTip && !tip ? $('.nav [aria-current]') : !ui.sheet && lastSheet && opener ? root.querySelector(opener) : key ? root.querySelector(key) : null;
  if (go) go.focus({ preventScroll: true });
  lastSheet = ui.sheet; lastView = view; lastTip = tip;
}
/* News from the circle must never interrupt someone typing or an open sheet. */
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
const refresh = () => { if (ui.sheet || typing()) save(); else render(); };
const syncNow = () => Net.sync(S, refresh);
function hideToast() { clearTimeout(toastT); $('#toast').hidden = true; undoS = null; }
function toast(m, snap) { undoS = snap || null; const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${snap ? '<button data-a="undo">Undo</button>' : ''}`; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(hideToast, 6000); }

/* ---------- actions ---------- */
function setToday(n) {
  const was = C.today(), p = C.portion(); A.read(n); const now = C.today(); if (now === was) return;
  toast(C.pos() >= PAGES ? 'Alhamdulillah' : now >= p && was < p ? 'Alhamdulillah, today is done' : now ? `${pl(now, 'page')} saved for today` : 'Today is cleared', prev);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast('Copied'); }
  catch { const m = $('#msg'); if (m) { m.focus(); m.select(); } toast(m ? 'Copying is blocked here. Select the text and copy it.' : 'Copying is blocked here. Use WhatsApp instead.'); }
}
/* Returns 'join', 'me' or '' when the pasted text is not a usable link. */
function useLink() {
  const l = readLink(ui.join); ui.bad = '';
  if (!l || (!l.code && !l.me)) { ui.bad = 'That link is not complete. Copy the whole link from WhatsApp and paste it again.'; return ''; }
  ui.join = ''; Net.clearFail();
  if (l.me) { restore(l.me); return 'me'; }
  const known = S.circles.find(c => c.code === l.code); if (known) { S.cur = known.id; return 'open'; }
  if (!inCircle()) Net.reset();
  S.code = l.code; return 'join';
}
const POST_FAIL = { offline: 'The circle could not be reached. Your message is still here, so try again when you are online.', many: 'You have posted 10 messages today. Try again tomorrow.', member: 'You are no longer in this circle.', server: 'The message could not be posted. Try again in a while.' };
const START_FAIL = { offline: 'The circle could not be reached. Try again when you are online.', started: 'You have started 3 circles, the most one person can start.', many: 'You are in 5 circles, the most one person can be in. Leave one to start another.', limit: 'No more circles can be started here. Ask the organiser.', server: 'The circle could not be started. Try again in a while.' };
const ACT = {
  tab(v) { ui.tab = v; ui.bad = ''; hideToast(); if (v === 'circle') { Net.clearFail(); syncNow(); } },
  pickc(v) { S.cur = v; },
  seepost(v) { S.cur = v; ui.tab = 'circle'; ui.toPosts = true; syncNow(); },
  fill(v) { ui.ptext = CHEER[+v]; ui.bad = ''; },
  post() {
    ui.ptext = $('#pm').value; const t = ui.ptext.trim();
    if (!t) { ui.bad = 'Write something first.'; return; }
    const c = shown(), cn = c.name || 'the circle'; ui.bad = ''; ui.busy = true; render();
    Net.say(S, c.id, t).then(e => { ui.busy = false; if (!e) { ui.sheet = null; ui.ptext = ''; toast(`Posted to ${cn}`); } else ui.bad = POST_FAIL[e] || POST_FAIL.server; render(); });
    return false;
  },
  unpost(v) { ask('Delete this message?', 'It disappears for everyone in the circle.', 'Delete it', () => Net.unsay(S, v).then(ok => { if (!ok) toast('The circle could not be reached. Try again when you are online.'); refresh(); })); },
  slot(v, el) { v = +v; setToday(C.today() >= v ? v - +el.dataset.n : v); },
  all() { setToday(C.portion()); },
  stop() { hideToast(); ui.tmp = C.today() ? C.pos() : Math.min(PAGES, C.before() + C.portion()); ui.sheet = 'stop'; },
  open(v) { ui.sheet = v; ui.tmp = v === 'off' ? 3 : 0; ui.bad = ''; ui.cname = ''; hideToast(); },
  close() { if (ui.busy) return false; ui.sheet = null; ui.ask = null; ui.bad = ''; },
  tmp(v) { ui.tmp += +v; }, tmpoff(v) { ui.tmp += +v; }, tmpday(v) { ui.tmp += +v; },
  savestop() { ui.sheet = null; setToday(ui.tmp - C.before()); },
  saveoff() { A.daysOff(ui.tmp); ui.sheet = null; toast(`${pl(ui.tmp, 'day')} off. Your place is kept.`, prev); },
  endoff() { A.endOff(); toast('Welcome back', prev); },
  day(v) { if (+v === S.day) { ui.tab = 'today'; return; } hideToast(); ui.pick = +v; ui.tmp = S.log[v] || 0; ui.sheet = 'day'; },
  saveday() { A.readOn(ui.pick, ui.tmp); ui.sheet = null; toast(`Saved. You're on page ${Math.min(PAGES, C.pos() + 1)}.`, prev); },
  goon(v) { if (+v) A.plan(+v, 0); S.settledOn = S.day; toast(+v ? `${v} pages a day from today` : `Staying with ${S.base} a day`, prev); },
  ready() { S.ready = true; toast('Your Ramadhan khatmah is set', prev); },
  again() { A.again(20); toast('A new khatmah, from page 1', prev); },
  base(v) { A.plan(S.base + +v, S.fri); }, fri() { A.plan(S.base, S.fri ? 0 : 2); }, fit() { A.plan(C.need(), 0); },
  pray(v) { S.pray[v] = S.pray[v] ? 0 : 1; }, pages() { S.pages = !S.pages; }, ram(v) { S.ram = +v; },
  react(v) { Net.react(S, v, !Net.circle(S).mine.includes(v), refresh); return false; },
  sync() { syncNow(); return false; },
  join() { const alone = !inCircle(), r = useLink(); if (!r) return; ui.sheet = null; if (r === 'join') { if (alone) S.tour = 'circle'; syncNow(); } },
  start() {
    const n = readName($('#cn').value); ui.cname = n;
    if (!n) { ui.bad = 'Give the circle a name.'; return; }
    ui.bad = ''; ui.busy = true; render();
    Net.start(S, n).then(r => {
      ui.busy = false;
      if (r.id) ui.sheet = 'invite'; else ui.bad = START_FAIL[r.error] || START_FAIL.server;
      render();
    });
    return false;
  },
  tour(v) {
    const l = tips(), i = l.indexOf(ui.step);
    if (v === 'next' && i < l.length - 1) { ui.step = l[i + 1]; return; }
    ui.tab = S.tour === 'circle' || Net.failed || TROUBLE[Net.status] ? 'circle' : 'today'; S.tour = ''; ui.step = null;
  },
  replay() { hideToast(); S.tour = 'all'; ui.step = null; },
  savename() { const n = readName($('#rn').value); if (n) S.name = n; ui.sheet = null; },
  copy() { copy($('#msg')?.value || message); return false; },
  ics() {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([calendar()], { type: 'text/calendar' }));
    a.href = u; a.download = 'road-to-ramadhan.ics'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
    ui.sheet = null; toast('Open the file to add your reminders');
  },
  install() { installer?.prompt(); installer = null; ui.sheet = null; },
  leave() {
    const c = shown(), name = c.name || 'the circle'; ui.busy = true; render();
    Net.leave(S, c.id).catch(() => false).then(r => {
      ui.busy = false; ui.sheet = null;
      if (r === 'all') { S.code = ''; S.circles = []; S.cur = ''; S.id = rand(16); S.key = rand(32); }
      if (r === 'one') S.cur = '';
      toast(r ? `You left ${name}` : 'The circle could not be reached. Try again when you are online.'); render();
    });
    return false;
  },
  yes() { const a = ui.ask; ui.sheet = null; ui.ask = null; a.act(); },
  undo() { if (undoS) { adoptState(JSON.parse(undoS)); hideToast(); } },
  ob(v) {
    v = +v; ui.bad = '';
    if (v === 1 && ui.ob === 0) {
      S.name = readName(S.name);
      if (!S.code && ui.join.trim()) { const r = useLink(); if (r !== 'join') return; }
      if (!S.name) { ui.bad = S.code ? 'Enter a name so your circle knows you.' : 'Enter your name to begin.'; return; }
    }
    if (v > 2) { S.started = true; S.tour = 'all'; S.joined = S.rs = S.day; ui.tab = 'today'; ui.glow = null; navigator.storage?.persist?.(); } else ui.ob = v;
  }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const a = el.dataset.a; if (['open', 'stop', 'day'].includes(a)) opener = sel(el);
  prev = JSON.stringify(S);
  if (ACT[a](el.dataset.v, el) === false) return;
  render();
  if (JSON.stringify(S) !== prev) Net.soon(() => S, refresh);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'rg') { ui.tmp = +t.value; $('.sheet .num strong').textContent = ui.tmp; $('#tn').innerHTML = tmpNote(); const b = document.querySelectorAll('.sheet .step'); b[0].disabled = ui.tmp <= +t.min; b[1].disabled = ui.tmp >= +t.max; }
  if (t.id === 'msg') $('#wa').href = wa(t.value);
  if (t.id === 'nm') { S.name = t.value; save(); }
  if (t.id === 'jl') ui.join = t.value;
  if (t.id === 'cn') ui.cname = t.value;
  if (t.id === 'pm') { ui.ptext = t.value; const a = $('#wa'); if (a) a.href = wa(t.value); }
  if (t.dataset.time && /^\d\d:\d\d/.test(t.value)) { S.times[t.dataset.time] = t.value.slice(0, 5); save(); }
});
document.addEventListener('change', e => { if (e.target.id === 'fp') { S.from = clamp(Math.round(+e.target.value) || 1, 1, PAGES) - 1; render(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !ui.busy && (ui.sheet || $('.tip'))) { ui.sheet ? ACT.close() : ACT.tour('end'); render(); }
  if (e.key === 'Enter' && ['nm', 'jl', 'rn', 'cn'].includes(e.target.id)) { e.preventDefault(); $('[data-a=savename],[data-a=join],[data-a=start],.foot .btn')?.click(); }
});
addEventListener('resize', place); document.fonts?.ready.then(place);
addEventListener('hashchange', () => { fromHash(); render(); syncNow(); });
addEventListener('storage', e => { if ((e.key === KEY && e.newValue) || e.key === null) { follow(); refresh(); } });   // another tab changed the reading
/* Take over what another tab saved, without saving it again: two tabs must never echo each other. */
function follow() { load(); saved = JSON.stringify(S); }
/* A frozen tab can miss that event, so look again on waking. */
function catchUp() { let now = null; try { now = localStorage.getItem(KEY); } catch {} if (!now || now === stored) return false; follow(); return true; }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; });
/* A new day may have begun while the app was in the background. */
function wake() {
  if (document.visibilityState !== 'visible') return;
  if (catchUp()) { ui.sheet = null; render(); }
  if (localDay() !== S.day) { C.tick(localDay()); ui.glow = null; ui.sheet = null; render(); }
  syncNow();
}
document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
setInterval(() => { if (localDay() !== S.day || ui.tab === 'circle') wake(); }, 60000);

load(); fromHash(); render(); syncNow();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
