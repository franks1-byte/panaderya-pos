// Ingredient amounts are stored in thousandths (1.5 kg is 1500), for the same
// reason money is stored in centavos.

/** "1.5" -> 1500. Returns null when the text is not a valid amount. */
export function parseQty(text) {
  const match = /^(\d{1,6})(?:\.(\d{1,3}))?$/.exec(String(text).replace(/[,\s]/g, ''));
  return match ? Number(match[1]) * 1000 + Number((match[2] ?? '').padEnd(3, '0')) : null;
}

/** 1500 -> "1.5" */
export const formatQty = (qty) => (qty / 1000).toLocaleString('en-PH', { maximumFractionDigits: 3 });

/** The price of an amount, in centavos. */
export const costOf = (qty, unitPrice) => Math.round((qty * unitPrice) / 1000);
