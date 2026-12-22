// Money is stored as whole centavos (integers), never as decimals.
// In JavaScript 0.1 + 0.2 is 0.30000000000000004, and errors like that
// add up over thousands of sales.

/** "1,250.50" -> 125050. Returns null when the text is not a valid amount. */
export function parsePeso(text) {
  const clean = String(text).replace(/[₱,\s]/g, '');
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(clean);
  if (!match) return null;
  const [, pesos, centavos = ''] = match;
  return Number(pesos) * 100 + Number(centavos.padEnd(2, '0'));
}

/** 125050 -> "₱1,250.50" */
export function formatPeso(centavos) {
  const sign = centavos < 0 ? '-' : '';
  const abs = Math.abs(centavos);
  const pesos = Math.floor(abs / 100).toLocaleString('en-PH');
  return `${sign}₱${pesos}.${String(abs % 100).padStart(2, '0')}`;
}

/** 125050 -> "1250.50", for putting an amount back in a form field. */
export function toInput(centavos) {
  return `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;
}
