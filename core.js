/* The plan: dates, pages and forecasts. No screen code here, so it can be tested alone. */
export const PAGES = 604;
const DAY = 864e5, START = Date.UTC(2026, 11, 11);            // day 0 = Fri 11 Dec 2026 = 1 Rajab 1448
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export const PRAY = ['Subuh','Zohor','Asar','Maghrib','Isyak'];
const SUR="Al-Fatihah 1,Al-Baqarah 2,Ali 'Imran 50,An-Nisa' 77,Al-Ma'idah 106,Al-An'am 128,Al-A'raf 151,Al-Anfal 177,At-Tawbah 187,Yunus 208,Hud 221,Yusuf 235,Ar-Ra'd 249,Ibrahim 255,Al-Hijr 262,An-Nahl 267,Al-Isra' 282,Al-Kahf 293,Maryam 305,Ta-Ha 312,Al-Anbiya' 322,Al-Hajj 332,Al-Mu'minun 342,An-Nur 350,Al-Furqan 359,Ash-Shu'ara' 367,An-Naml 377,Al-Qasas 385,Al-'Ankabut 396,Ar-Rum 404,Luqman 411,As-Sajdah 415,Al-Ahzab 418,Saba' 428,Fatir 434,Ya-Sin 440,As-Saffat 446,Sad 453,Az-Zumar 458,Ghafir 467,Fussilat 477,Ash-Shura 483,Az-Zukhruf 489,Ad-Dukhan 496,Al-Jathiyah 499,Al-Ahqaf 502,Muhammad 507,Al-Fath 511,Al-Hujurat 515,Qaf 518,Adh-Dhariyat 520,At-Tur 523,An-Najm 526,Al-Qamar 528,Ar-Rahman 531,Al-Waqi'ah 534,Al-Hadid 537,Al-Mujadilah 542,Al-Hashr 545,Al-Mumtahanah 549,As-Saff 551,Al-Jumu'ah 553,Al-Munafiqun 554,At-Taghabun 556,At-Talaq 558,At-Tahrim 560,Al-Mulk 562,Al-Qalam 564,Al-Haqqah 566,Al-Ma'arij 568,Nuh 570,Al-Jinn 572,Al-Muzzammil 574,Al-Muddaththir 575,Al-Qiyamah 577,Al-Insan 578,Al-Mursalat 580,An-Naba' 582,An-Nazi'at 583,'Abasa 585,At-Takwir 586,Al-Infitar 587,Al-Inshiqaq 589,Al-Buruj 590,At-Tariq 591,Al-Ghashiyah 592,Al-Fajr 593,Al-Balad 594,Ash-Shams 595,Ad-Duha 596,At-Tin 597,Al-Qadr 598,Az-Zalzalah 599,Al-Qari'ah 600,Al-'Asr 601,Quraysh 602,Al-Kafirun 603,Al-Ikhlas 604".split(',').map(s=>{const k=s.lastIndexOf(' ');return[s.slice(0,k),+s.slice(k+1)]});
export const surah = p => { let r = SUR[0][0]; for (const [n, s] of SUR) if (s <= p) r = n; return r; };
export const juzStart = n => n === 1 ? 1 : n === 31 ? 605 : n === 7 ? 121 : n === 11 ? 201 : (n - 1) * 20 + 2;
export const juzOf = p => { let j = 1; while (j < 30 && juzStart(j + 1) <= p) j++; return j; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export const date = i => new Date(START + i * DAY);
export const iso = i => date(i).toISOString().slice(0, 10);
export const indexOf = s => Math.round((Date.parse(s + 'T00:00:00Z') - START) / DAY);
export const dayNow = (d = new Date()) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - START) / DAY);
export const fmt = i => { const d = date(i); return `${WD[d.getUTCDay()]}\u00a0${d.getUTCDate()}\u00a0${MON[d.getUTCMonth()]}`; };
export const weekday = i => date(i).getUTCDay();
export const isFri = i => weekday(i) === 5;

let S;                                                        // the reader's saved state
export const bind = s => { S = s; };
export const fresh = day => ({ v: 1, id: '', key: '', code: '', circles: [], cur: '', name: '', started: false, tour: '', day, joined: day, rs: day, from: 0,
  log: {}, off: {}, base: 10, fri: 0, pray: [1, 1, 1, 1, 1], times: ['06:20', '13:40', '17:00', '19:45', '21:00'],
  pages: true, ram: 59, settledOn: null, keep: null, was: null, ready: false, done: 0 });

/* Months after Ramadhan are approximate: only their names are shown. */
export const months = () => { let a = 0; return [['Rajab', 30], ["Sha'ban", S.ram - 30], ['Ramadhan', 30], ['Shawwal', 29], ["Dhul-Qa'dah", 30], ['Dhul-Hijjah', 29], ['Muharram', 30]]
  .map(([m, n]) => { const r = { m, a, n }; a += n; return r; }); };
export const hij = i => { const l = months(), x = l.find(q => i < q.a + q.n) || l[l.length - 1]; return { m: x.m, d: i - x.a + 1 }; };

export const inRam = (i = S.day) => i >= S.ram && i < S.ram + 30;
export const waiting = () => S.day < S.rs;                    // next khatmah has been set but has not begun
export const before = () => { let t = S.from; for (const i in S.log) if (+i >= S.rs && +i < S.day) t += S.log[i]; return Math.min(t, PAGES); };
export const today = () => waiting() ? 0 : S.log[S.day] || 0;
export const pos = () => Math.min(PAGES, before() + today());
/* The page reached at the end of day i, or null for a day before this khatmah began. */
export const reachedOn = i => { if (i < S.rs) return null; let t = S.from; for (const k in S.log) if (+k >= S.rs && +k <= i) t += S.log[k]; return Math.min(t, PAGES); };
/* Weeks start on Monday. */
export const monday = (i = S.day) => i - (weekday(i) + 6) % 7;
export const weekRead = () => { let t = 0; for (let i = monday(); i <= S.day; i++) t += S.log[i] || 0; return t; };
const goal = (i, base = S.base, fri = S.fri) => S.off[i] ? 0 : base + (isFri(i) ? fri : 0);
const kept = () => S.keep && S.keep.day === S.day ? S.keep.n : null;
export const portion = () => waiting() ? 0 : Math.min(kept() ?? goal(S.day), PAGES - before());
/* The date to aim for: Ramadhan itself, or its last day once it has begun. */
export const end = () => S.day < S.ram ? S.ram : S.day < S.ram + 30 ? S.ram + 30 : Infinity;

export function finish(base = S.base, fri = S.fri) {
  let i, p;
  if (waiting()) { i = S.rs - 1; p = S.from; }
  else { i = S.day; p = before() + Math.max(today(), S.off[i] ? 0 : kept() ?? goal(i, base, fri)); }
  while (p < PAGES && i < S.day + 900) { i++; p += goal(i, base, fri); }
  return i;
}
/* Pages a day from here that still finish in time. */
export function need(off = S.off) {
  if (end() === Infinity) return S.base;
  const read = today() ? 1 : 0; let d = 0;
  for (let i = Math.max(S.day + read, S.rs); i < end(); i++) if (!off[i]) d++;
  const left = PAGES - (read ? before() + Math.max(today(), portion()) : before());
  return Math.max(1, Math.ceil(left / Math.max(1, d)));
}
export const late = f => f >= end();
export const when = i => { const g = S.ram - i;
  if (g > 1) return `${g} days before Ramadhan`;
  if (g === 1) return 'the day before Ramadhan';
  if (i < S.ram + 30) return `on day ${i - S.ram + 1} of Ramadhan`;
  return `${pl(i - S.ram - 29, 'day')} after Ramadhan`; };
/* Days in a row with nothing logged, right before today. Days before joining don't count. */
export const missedRun = () => { let n = 0; for (let i = S.day - 1; i >= Math.max(S.rs, S.joined) && !S.log[i] && !S.off[i]; i--) n++; return n; };
export const split = n => { const on = PRAY.map((p, i) => i).filter(i => S.pray[i]), list = on.length ? on : [-1];
  return list.map((p, k) => ({ p, n: Math.floor(n / list.length) + (k < n % list.length ? 1 : 0) })).filter(x => x.n); };
export const planText = () => `${pl(S.base, 'page')} a day${S.fri ? `, ${S.base + S.fri} on Fridays` : ''}`;

export const actions = {
  read(n) { n = clamp(Math.round(n), 0, PAGES - before()); if (n) { S.log[S.day] = n; delete S.off[S.day]; } else delete S.log[S.day]; },
  readOn(i, n) { n = clamp(Math.round(n) || 0, 0, 99); if (i >= S.rs) n = Math.min(n, PAGES - (pos() - (S.log[i] || 0))); if (n) { S.log[i] = n; delete S.off[i]; } else delete S.log[i]; },
  daysOff(n) { const s = today() ? 1 : 0; if (s) S.keep = { day: S.day, n: portion() }; S.was = { base: S.base, fri: S.fri };
    for (let i = 0; i < n; i++) S.off[S.day + s + i] = 1;
    const k = need(); if (S.day + s + n < end() && k > S.base) { S.base = k; S.fri = 0; } },
  endOff() { for (const i in S.off) if (+i >= S.day) delete S.off[i]; if (S.was) Object.assign(S, S.was); S.was = null; },
  plan(base, fri) { S.base = clamp(base, 1, 40); S.fri = fri; S.was = null; S.keep = null; },
  /* A new khatmah starts today, or tomorrow when today's reading finished the last one. */
  again(base = 20) { const start = S.log[S.day] ? S.day + 1 : S.day; S.done++; S.rs = start; S.from = 0; S.ready = false; S.keep = null; S.was = null; S.base = base; S.fri = 0; }
};
/* Call on opening and when the date changes. */
export function tick(day) { S.day = Math.max(0, day); if (S.ready && S.day >= S.ram && pos() >= PAGES) actions.again(20); }
