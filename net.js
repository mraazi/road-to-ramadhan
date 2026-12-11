/* The shared circle. Sends only name and check-ins, keeps working offline, catches up later. */
import { API } from './config.js';
import * as C from './core.js';

export const on = !!API;
const KEY = 'r2r.net', EMPTY = () => ({ sent: {}, circle: null, at: 0 });
export let N = EMPTY();
try { N = { ...N, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(N)); } catch {} };
export let status = 'idle';                                     // idle | busy | live | offline | code | full | key | server
export const reset = () => { N = EMPTY(); status = 'idle'; save(); };
export const adopt = () => { N.sent = {}; save(); };

/* What the circle should hold for one day. With sharing off it is only "read". */
const wanted = (S, i) => !S.log[i] ? '' : !S.pages ? '1||' : `1|${S.log[i]}|${i === S.day && i >= S.rs ? C.pos() : ''}`;
const changes = S => [...new Set([...Object.keys(S.log), ...Object.keys(N.sent)])].map(Number)
  .filter(i => i >= 0 && i <= S.day && (N.sent[i] || '') !== wanted(S, i)).sort((a, b) => b - a).slice(0, 100);
const num = v => v === '' || v === undefined ? null : +v;

async function post(S, body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    /* A plain-text body keeps this a simple request, which Apps Script needs. */
    const r = await fetch(API, { method: 'POST', signal: stop.signal,
      body: JSON.stringify({ id: S.id, key: S.key, code: S.code, name: S.name, date: C.iso(S.day), ...body }) });
    return await r.json();
  } finally { clearTimeout(t); }
}

function take(S, r) {
  if (!r.ok) { status = ['code', 'full', 'key'].includes(r.error) ? r.error : 'server'; return; }
  status = 'live'; N.circle = r; N.at = Date.now();
  if (r.code) S.code = r.code;
  const d = C.indexOf(r.ramadhan);
  if (d >= 58 && d <= 61) S.ram = d;
  save();
}

let running = false, again = false, timer;
export async function sync(S, done) {
  if (!on || !S.code || !S.name || !S.started) return;
  if (running) { again = true; return; }
  running = true;
  if (!N.circle && status !== 'busy') { status = 'busy'; done(); }
  try {
    const sent = changes(S).map(i => [i, wanted(S, i)]), who = S.id;
    const r = await post(S, { a: 'sync', days: sent.map(([i, w]) => { const [y, p, g] = w.split('|'); return [C.iso(i), y ? 1 : 0, num(p), num(g)]; }) });
    if (S.id === who && S.code) {
      if (r.ok) for (const [i, w] of sent) if (w) N.sent[i] = w; else delete N.sent[i];
      take(S, r);
    }
  } catch { status = 'offline'; }
  running = false; done();
  if (again) { again = false; sync(S, done); }
}
export const soon = (get, done) => { clearTimeout(timer); timer = setTimeout(() => sync(get(), done), 900); };

export async function react(S, to, yes, done) {
  const c = N.circle; if (!c) return;
  const was = c.mine;
  c.mine = yes ? [...was, to] : was.filter(x => x !== to); done();
  try { const r = await post(S, { a: 'react', to, on: yes }); if (r.ok) take(S, r); else c.mine = was; }
  catch { c.mine = was; status = 'offline'; }
  done();
}
/* Waits for a check-in already on its way, which would otherwise add the person back. */
export async function leave(S) { clearTimeout(timer); again = false; while (running) await new Promise(r => setTimeout(r, 60)); const r = await post(S, { a: 'leave' }); if (r.ok) reset(); return !!r.ok; }

/* Yesterday's circle is never shown as today's. */
export function circle(S) {
  const c = N.circle; if (!c) return null;
  const now = c.date === C.iso(S.day);
  return { members: c.members, total: c.total, here: now ? c.here.filter(h => h.id !== S.id) : [], duas: now ? c.duas : [], mine: now ? c.mine : [] };
}
