// Keeps the event list in Supabase. The phone holds a copy in memory only.
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import { fold, validate } from './ledger.js';

const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
export const auth = client.auth;

let mode = 'out'; // 'out' (not signed in), 'shop' (saved online) or 'demo' (memory only)
let events = [];
let state = fold(events);
let last = 0; // number of the newest event this phone has seen
let unsure = null; // an event whose save got no answer
let onChange = () => {};

export const getMode = () => mode;
export const getEvents = () => events;
export const getState = () => state;

function show(newEvents, newLast) {
  events = newEvents;
  last = newLast;
  state = fold(events);
  onChange();
}

async function call(name, args) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw error;
  return data;
}

async function load() {
  const data = await call('load_events');
  if (data.last !== last || mode !== 'shop') {
    mode = 'shop';
    show(data.events, data.last);
  }
}

/** Starts the app. Throws when the owner is signed in but there is no internet. */
export async function openStore(listener) {
  onChange = listener;
  const { data } = await auth.getSession();
  if (data.session) await load();
  else onChange();
}

// Another phone may have added sales while this one was in a pocket.
document.addEventListener('visibilitychange', () => {
  if (mode === 'shop' && !document.hidden && !document.querySelector('dialog')) load().catch(() => {});
});

export function openDemo(sample) {
  mode = 'demo';
  show(sample, 0);
}

const isStale = (error) => error.code === 'PT409';

function explain(error) {
  if (error.code === 'PT401' || error.code === 'PGRST301') return 'You were signed out. Sign in again to save.';
  return 'Not saved. Check the internet, then try again.';
}

/** Checks and saves one event. Returns a problem to show, or null when saved. */
export async function record(type, fields) {
  // If the last try got no answer, it may have been saved anyway. Trying the
  // same thing again reuses its ID, so one sale is never saved twice.
  const key = JSON.stringify([type, fields]);
  const event = unsure?.key === key
    ? unsure.event
    : { id: crypto.randomUUID(), at: new Date().toISOString(), type, ...fields };

  if (mode === 'demo') {
    const problem = validate(events, event);
    if (!problem) show([...events, event], 0);
    return problem;
  }
  try {
    if (unsure) await load();
    for (let tries = 0; tries < 4; tries++) {
      if (events.some((e) => e.id === event.id)) break;
      const problem = validate(events, event);
      if (problem) return problem;
      try {
        const seq = await call('append_event', { p_last: last, p_event: event });
        show([...events, event], seq);
        break;
      } catch (error) {
        // Another phone saved first. Get its events, then check this one again.
        if (!isStale(error) || tries === 3) throw error;
        await load();
      }
    }
    unsure = null;
    return null;
  } catch (error) {
    unsure = { key, event };
    return explain(error);
  }
}

/** Replaces everything, for restoring a backup or clearing the shop. */
export async function replaceAll(newEvents) {
  if (mode === 'demo') {
    show(newEvents, 0);
    return null;
  }
  try {
    show(newEvents, await call('replace_events', { p_last: last, p_events: newEvents }));
    return null;
  } catch (error) {
    if (!isStale(error)) return explain(error);
    await load().catch(() => {});
    return 'Another phone just added records. Check them, then try again.';
  }
}
