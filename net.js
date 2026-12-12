/* The shared circles. Sends only name and check-ins, keeps working offline, catches up later. */
import { API } from './config.js';
import * as C from './core.js';

export const on = !!API;
const KEY = 'r2r.net', EMPTY = () => ({ sent: {}, circle: null, at: 0 });
export let N = EMPTY();
try { N = { ...N, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(N)); } catch {} };
export let status = 'idle';                                     // idle | busy | live | offline | key | server
export let failed = '';                                         // why the last invite link didn't work: code | full | many
export const clearFail = () => { failed = ''; };
export const reset = () => { N = EMPTY(); status = 'idle'; save(); };
export const adopt = () => { N.sent = {}; save(); };

/* What the circle should hold for one day: read, pages, and the page reached by the end of it. With sharing off it is only "read". */
const wanted = (S, i) => !S.log[i] ? '' : !S.pages ? '1||' : `1|${S.log[i]}|${C.reachedOn(i) ?? ''}`;
const changes = S => [...new Set([...Object.keys(S.log), ...Object.keys(N.sent)])].map(Number)
  .filter(i => i >= 0 && i <= S.day && (N.sent[i] || '') !== wanted(S, i)).sort((a, b) => b - a).slice(0, 100);
const num = v => v === '' || v === undefined ? null : +v;

async function post(S, body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    /* A plain-text body keeps this a simple request, which Apps Script needs. */
    const r = await fetch(API, { method: 'POST', signal: stop.signal,
      body: JSON.stringify({ id: S.id, key: S.key, name: S.name, date: C.iso(S.day), ...body }) });
    return await r.json();
  } finally { clearTimeout(t); }
}

/* asked: the invite code this request tried to join with. */
function take(S, r, asked = '') {
  /* A script from before circles answers for its one circle. */
  if (r.ok && !r.circles && 'members' in r) r = { ...r, circles: [{ id: 'main', name: '', code: r.code || asked, members: r.members, here: r.here, total: r.total }], joined: asked ? 'main' : undefined };
  if (asked && S.code === asked) S.code = '';
  if (!r.ok) {
    /* Not a member anywhere: the link was dead, or the organiser took this person out. */
    if (['code', 'full', 'many'].includes(r.error)) { failed = r.error; S.circles = []; S.cur = ''; N.circle = null; status = 'idle'; save(); return; }
    status = r.error === 'key' ? 'key' : 'server'; return;
  }
  status = 'live'; N.circle = r; N.at = Date.now();
  S.circles = r.circles.map(c => ({ id: c.id, name: c.name, code: c.code }));
  if (r.joined) S.cur = r.joined;
  if (r.fail) failed = r.fail;
  const d = C.indexOf(r.ramadhan);
  if (d >= 58 && d <= 61) S.ram = d;
  save();
}

let running = false, again = false, timer;
export async function sync(S, done) {
  if (!on || !S.name || !S.started || (!S.code && !S.circles.length)) return;
  if (running) { again = true; return; }
  running = true;
  if (!N.circle && status !== 'busy') { status = 'busy'; done(); }
  try {
    const sent = changes(S).map(i => [i, wanted(S, i)]), who = S.id, asked = S.code;
    const r = await post(S, { a: 'sync', code: asked || undefined, days: sent.map(([i, w]) => { const [y, p, g] = w.split('|'); return [C.iso(i), y ? 1 : 0, num(p), num(g)]; }) });
    if (S.id === who) {
      if (r.ok && (!r.circles || r.circles.length)) for (const [i, w] of sent) if (w) N.sent[i] = w; else delete N.sent[i];
      take(S, r, asked);
    }
  } catch { status = 'offline'; }
  running = false; done();
  if (again) { again = false; sync(S, done); }
}
export const soon = (get, done) => { clearTimeout(timer); timer = setTimeout(() => sync(get(), done), 900); };
const settle = async () => { clearTimeout(timer); again = false; while (running) await new Promise(r => setTimeout(r, 60)); };

export async function react(S, to, yes, done) {
  const c = N.circle; if (!c) return;
  const was = c.mine;
  c.mine = yes ? [...was, to] : was.filter(x => x !== to); done();
  try { const r = await post(S, { a: 'react', to, on: yes }); if (r.ok) take(S, r); else c.mine = was; }
  catch { c.mine = was; status = 'offline'; }
  done();
}
/* Posts a message to one circle. Returns '' when it is posted, or why it was not. */
export async function say(S, circle, text) {
  await settle();
  try { const r = await post(S, { a: 'post', circle, text }); if (r.ok && r.circles) { take(S, r); return ''; } return r.error || 'server'; }
  catch { return 'offline'; }
}
export async function unsay(S, id) {
  try { const r = await post(S, { a: 'unpost', post: id }); if (r.ok) take(S, r); return !!r.ok; } catch { return false; }
}
/* Returns the new circle's id, or why it could not be started. */
export async function start(S, name) {
  await settle();
  try { const r = await post(S, { a: 'start', circle: name }); if (r.ok && r.joined) { take(S, r); return { id: r.joined }; } return { error: r.error || 'server' }; }
  catch { return { error: 'offline' }; }
}
/* Leaves one circle. Leaving the last one deletes the person from the sheet: returns 'one', 'all' or false.
   Waits for a check-in already on its way, which would otherwise add the person back. */
export async function leave(S, id) {
  await settle();
  const r = await post(S, { a: 'leave', circle: id });
  if (!r.ok) return false;
  if (r.left === 'one') { if (r.circles) take(S, r); else S.circles = S.circles.filter(c => c.id !== id); return 'one'; }
  reset(); return 'all';
}

/* The circle on screen. Yesterday's readers are never shown as today's. */
export function circle(S) {
  const c = N.circle, list = c && c.circles; if (!list || !list.length) return null;
  const one = list.find(x => x.id === S.cur) || list[0], now = c.date === C.iso(S.day), week = c.date && C.monday(C.indexOf(c.date)) === C.monday(S.day);
  /* Everyone in the circle. Older scripts send only today's readers. Yesterday's news is not today's. */
  const people = one.people ? one.people.map(p => ({ ...p, read: now && p.read, today: now ? p.today : p.today == null ? null : 0, week: week || p.week == null ? p.week : 0 })) : null;
  return { id: one.id, name: one.name, code: one.code, members: one.members, total: one.total, here: now ? one.here.filter(h => h.id !== S.id) : [], people, duas: now ? c.duas : [], mine: now ? c.mine : [], posts: one.posts || [] };
}
/* The newest message from someone else, in any of your circles, if it is under a day and a half old. */
export function latest(S) {
  const c = N.circle; let best = null; if (!c || !c.circles) return null;
  for (const x of c.circles) for (const p of x.posts || []) if (p.by !== S.id && Date.now() - Date.parse(p.at) < 36 * 36e5 && (!best || p.at > best.at)) best = { ...p, circle: x.id, cname: x.name };
  return best;
}
/* Everyone who read today, across all your circles, each once. */
export function friends(S) {
  const c = N.circle; if (!c || !c.circles || c.date !== C.iso(S.day)) return [];
  const seen = new Map(); for (const x of c.circles) for (const h of x.here) if (h.id !== S.id) seen.set(h.id, h);
  return [...seen.values()];
}
