// Reads QR Ph codes, the standard behind GCash and bank QR codes. The text is a
// chain of fields: 2 digits of name, 2 digits of length, then the value.

function crc16(text) {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Returns { name } for a payment QR code, or null when it is something else. */
export function readQrPh(text) {
  if (!/^000201[\x20-\x7e]{10,500}$/.test(text)) return null;
  const body = text.slice(0, -4);
  if (!body.endsWith('6304') || crc16(body) !== text.slice(-4).toUpperCase()) return null;
  const fields = {};
  for (let i = 0; i < text.length;) {
    const length = Number(text.slice(i + 2, i + 4));
    if (!/^\d{4}$/.test(text.slice(i, i + 4)) || i + 4 + length > text.length) return null;
    fields[text.slice(i, i + 2)] = text.slice(i + 4, i + 4 + length);
    i += 4 + length;
  }
  return { name: fields['59'] ?? '' };
}
