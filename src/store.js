// Saves the event list in IndexedDB, the database built into the browser.
import { fold, validate } from './ledger.js';

const DB = 'panaderya';
const TABLE = 'events';

let db;
let events = [];
let state = fold(events);
let onChange = () => {};
const otherTabs = new BroadcastChannel('panaderya');

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    // The auto-increment key keeps events in the order they were recorded.
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE, { autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs `work` in one transaction: all of it is saved, or none of it. */
function write(work) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE, 'readwrite');
    work(tx.objectStore(TABLE));
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

function readAll() {
  return new Promise((resolve, reject) => {
    const request = db.transaction(TABLE).objectStore(TABLE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function reload() {
  events = await readAll();
  state = fold(events);
  onChange();
}

export const getEvents = () => events;
export const getState = () => state;

export async function openStore(listener) {
  onChange = listener;
  db = await openDb();
  otherTabs.onmessage = reload;
  navigator.storage?.persist?.(); // ask the browser not to clear the data
  await reload();
}

/** Checks and saves one event. Returns a problem to show, or null when saved. */
export async function record(type, fields) {
  const event = { id: crypto.randomUUID(), at: new Date().toISOString(), type, ...fields };
  const problem = validate(events, event);
  if (problem) return problem;
  try {
    await write((table) => table.add(event));
  } catch {
    return 'This could not be saved. Check if the phone is out of storage.';
  }
  await reload();
  otherTabs.postMessage('changed');
  return null;
}

/** Replaces everything, for restoring a backup or loading the sample shop. */
export async function replaceAll(newEvents) {
  await write((table) => {
    table.clear();
    for (const event of newEvents) table.add(event);
  });
  await reload();
  otherTabs.postMessage('changed');
}
