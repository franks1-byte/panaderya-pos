// Draws and scans QR codes.
import qrcode from '../vendor/qrcode.js';
import { h, openSheet } from './dom.js';

const PREFIX = 'panaderya:bread:';
export const breadCode = (id) => PREFIX + id;
export const readBreadCode = (text) => (text.startsWith(PREFIX) ? text.slice(PREFIX.length) : null);

/** Draws text as a QR code. The white edge is part of it: scanners need it. */
export function qrImage(text, label) {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
  }
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size + 8} ${size + 8}`);
  svg.setAttribute('class', 'qr');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const ink = document.createElementNS(NS, 'path');
  ink.setAttribute('d', path);
  svg.append(ink);
  return svg;
}

let reader;
/** Loads the QR reader the first time it is needed. */
function loadReader() {
  reader ??= new Promise((resolve, reject) => {
    document.head.append(h('script', {
      src: 'vendor/jsQR.js', onload: () => resolve(window.jsQR), onerror: () => { reader = null; reject(new Error('offline')); },
    }));
  });
  return reader;
}

const canvas = document.createElement('canvas');
const pen = canvas.getContext('2d', { willReadFrequently: true });

function readFrom(jsQR, source, width, height, longest) {
  const scale = Math.min(1, longest / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  pen.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height)?.data ?? null;
}

/**
 * Opens the camera. `onCode(text, close)` is called for each code and returns
 * a message to show. The same code counts again once it has left the camera.
 */
export function openScanner({ title, hint, onCode }) {
  const video = h('video', { playsinline: true, muted: true });
  video.muted = true;
  const message = h('p.scan-message', { role: 'status' }, hint);
  const sheet = openSheet(title,
    h('div.camera', {}, video),
    message,
    h('label.button', {}, 'Use a photo instead', h('input', { type: 'file', accept: 'image/*', onchange: readPhoto })));
  let stream;
  let open = true;
  const close = () => sheet.close();
  sheet.addEventListener('close', () => {
    open = false;
    stream?.getTracks().forEach((track) => track.stop());
  });

  async function readPhoto(e) {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    try {
      const jsQR = await loadReader();
      const photo = await createImageBitmap(file);
      const text = readFrom(jsQR, photo, photo.width, photo.height, 1600)
        ?? readFrom(jsQR, photo, photo.width, photo.height, 700);
      message.textContent = text === null ? 'No QR code found in that photo.' : await onCode(text, close);
    } catch {
      message.textContent = 'That photo could not be read.';
    }
  }

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (!open) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      const jsQR = await loadReader();
      let seen = null;
      let seenAt = 0;
      while (open) {
        const text = video.videoWidth ? readFrom(jsQR, video, video.videoWidth, video.videoHeight, 640) : null;
        const now = performance.now();
        if (text !== null) {
          if (text !== seen || now - seenAt > 1000) {
            navigator.vibrate?.(60);
            message.textContent = await onCode(text, close) ?? '';
          }
          seen = text;
          seenAt = performance.now();
        }
        await new Promise((next) => { setTimeout(next, 120); });
      }
    } catch {
      if (open) message.textContent = 'The camera is not available. Allow it in the browser settings, or use a photo.';
    }
  })();
}

/** Prints one label for each bread. */
export function printLabels(breads, priceOf) {
  const labels = h('div', { id: 'print' }, breads.map((b) => h('div.label', {},
    qrImage(breadCode(b.id), `QR code for ${b.name}`), h('b', {}, b.name), h('span', {}, priceOf(b)))));
  document.body.append(labels);
  window.addEventListener('afterprint', () => labels.remove(), { once: true });
  window.print();
}
