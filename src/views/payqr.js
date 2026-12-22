// The owner's own GCash QR code, shown to customers when they pay.
import { h, openSheet, toast } from '../dom.js';
import { openScanner, qrImage } from '../qr.js';
import { readQrPh } from '../qrph.js';
import { getState, record } from '../store.js';

/** The QR code with a line of help, for the sale and payment forms. */
export function payQr() {
  const { gcashQr } = getState();
  return gcashQr
    ? [qrImage(gcashQr, 'Your GCash QR code'), h('p', {}, 'Ask the customer to scan this and send the amount.')]
    : [h('p.hint', {}, 'To show your GCash QR code here, add it first: go to Utang and tap My QR code.')];
}

function add() {
  openScanner({
    title: 'Add your GCash QR',
    hint: 'In GCash, open your QR code and save it. Then use the saved photo, or point the camera at it.',
    onCode: async (text, close) => {
      const code = readQrPh(text);
      const problem = await record('gcashQr', { text });
      if (problem) return problem;
      close();
      toast(code.name ? `GCash QR saved for ${code.name}` : 'GCash QR saved.');
      return '';
    },
  });
}

export function openMyQr() {
  const { gcashQr } = getState();
  const sheet = openSheet('My QR code',
    gcashQr && qrImage(gcashQr, 'Your GCash QR code'),
    gcashQr && h('p.sum', {}, 'Pays', h('b', {}, readQrPh(gcashQr)?.name || 'Name not shown')),
    h('p.hint', {}, gcashQr
      ? 'The customer scans this in GCash to pay a sale or utang. Send ₱1 to it once to check that it reaches you.'
      : 'Add your GCash QR code so customers can scan it to pay a sale or their utang.'),
    h('div.actions.stack', {},
      h(gcashQr ? 'button' : 'button.primary', { type: 'button', onclick: () => { sheet.close(); add(); } }, gcashQr ? 'Change QR code' : 'Add QR code'),
      gcashQr && h('button', {
        type: 'button',
        onclick: async () => {
          const problem = await record('gcashQr', { text: '' });
          sheet.close();
          toast(problem ?? 'GCash QR removed.');
        },
      }, 'Remove')));
}
