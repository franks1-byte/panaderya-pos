import { costOf } from './quantity.js';
import { saleCost, saleTotal } from './ledger.js';

/** The start (inclusive) and end (exclusive) of a day, week or month. */
export function periodOf(kind, date) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  if (kind === 'month') return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
  if (kind === 'week') {
    const sinceMonday = (date.getDay() + 6) % 7;
    return { start: new Date(y, m, d - sinceMonday), end: new Date(y, m, d - sinceMonday + 7) };
  }
  return { start: new Date(y, m, d), end: new Date(y, m, d + 1) };
}

/** Moves to the period before (-1) or after (+1) the one holding `date`. */
export function shiftPeriod(kind, date, step) {
  const { start } = periodOf(kind, date);
  const y = start.getFullYear();
  const m = start.getMonth();
  const d = start.getDate();
  if (kind === 'month') return new Date(y, m + step, 1);
  return new Date(y, m, d + step * (kind === 'week' ? 7 : 1));
}

const within = (event, { start, end }) => {
  const at = new Date(event.at);
  return at >= start && at < end;
};

/** Adds up everything that happened in a period. Voided records are left out. */
export function summarize(events, voided, period) {
  const sum = {
    sales: 0, cost: 0, spoiled: 0, expenses: 0, profit: 0,
    cashIn: 0, gcashIn: 0, gcashOut: 0, utangGiven: 0, utangPaid: 0, ingredients: 0,
    best: [],
  };
  const pieces = new Map();

  for (const e of events) {
    if (voided.has(e.id) || !within(e, period)) continue;
    if (e.type === 'sale') {
      const total = saleTotal(e);
      sum.sales += total;
      sum.cost += saleCost(e);
      if (e.method === 'cash') sum.cashIn += total;
      if (e.method === 'gcash') sum.gcashIn += total;
      if (e.method === 'utang') sum.utangGiven += total;
      for (const l of e.lines) pieces.set(l.name, (pieces.get(l.name) ?? 0) + l.qty);
    } else if (e.type === 'payment') {
      sum.utangPaid += e.amount;
      if (e.method === 'gcash') sum.gcashIn += e.amount;
      else sum.cashIn += e.amount;
    } else if (e.type === 'spoiled') {
      sum.spoiled += e.cost * e.qty;
    } else if (e.type === 'expense') {
      sum.expenses += e.amount;
      if (e.method === 'gcash') sum.gcashOut += e.amount;
    } else if (e.type === 'utang') {
      sum.utangGiven += e.amount;
    } else if (e.type === 'bought') {
      // Not taken from profit: the wholesale price of each bread covers it.
      const amount = costOf(e.qty, e.price);
      sum.ingredients += amount;
      if (e.method === 'gcash') sum.gcashOut += amount;
    } else if (e.type === 'gcashSent') {
      sum.gcashOut += e.amount; // money moved, not money spent
    }
  }
  sum.profit = sum.sales - sum.cost - sum.spoiled - sum.expenses;
  sum.best = [...pieces].map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty).slice(0, 5);
  return sum;
}

/** Sales for each day of a period, for the bar chart. */
export function dailySales(events, voided, period) {
  const days = [];
  for (let day = period.start; day < period.end; day = shiftPeriod('day', day, 1)) {
    days.push({ day, sales: 0 });
  }
  for (const e of events) {
    if (e.type !== 'sale' || voided.has(e.id) || !within(e, period)) continue;
    const bucket = days.findLast((b) => b.day <= new Date(e.at));
    bucket.sales += saleTotal(e);
  }
  return days;
}
