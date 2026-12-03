import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

export class ExtractError extends Error {}   // message is safe to show to the user

const WORKER = fileURLToPath(new URL('./extractWorker.js', import.meta.url));
const TIMEOUT_MS = 15_000;

// Real file types are checked by their first bytes, not just the name the user gave them.
const isPdf = (b) => b.subarray(0, 5).toString('latin1') === '%PDF-';
const isZip = (b) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;   // .docx is a zip file

function inWorker(kind, buffer) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER, {
      workerData: { kind, buffer },
      resourceLimits: { maxOldGenerationSizeMb: 256 },   // a zip bomb or huge PDF runs out of memory here, not in the API
    });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new ExtractError('That file took too long to read. Try a smaller or simpler file.'));
    }, TIMEOUT_MS);
    worker.once('message', (m) => { clearTimeout(timer); worker.terminate(); resolve(m); });
    worker.once('error', () => { clearTimeout(timer); reject(new ExtractError('We could not read that file. It may be damaged, password-protected or too large.')); });
  });
}

// Returns the plain text of an uploaded .txt, .pdf or .docx file.
export async function extractText(filename, buffer) {
  const ext = filename.split('.').pop().toLowerCase();

  if (ext === 'txt') {
    if (buffer.includes(0)) throw new ExtractError('That file does not look like plain text.');
    const plain = buffer.toString('utf-8').trim();
    if (plain.length < 20) throw new ExtractError('That file has too little text in it.');
    return plain;
  }
  if (ext === 'pdf') {
    if (!isPdf(buffer)) throw new ExtractError('That file is not a real PDF.');
  } else if (ext === 'docx') {
    if (!isZip(buffer)) throw new ExtractError('That file is not a real Word (.docx) document.');
  } else {
    throw new ExtractError('Upload a PDF, a Word (.docx) document or a .txt file.');
  }

  const result = await inWorker(ext, buffer);
  if (result.error) throw new ExtractError(result.error);

  // Tidy up: PDFs often come back with ragged spacing.
  const text = result.text.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 20) {
    throw new ExtractError(
      ext === 'pdf'
        ? "We couldn't find any text in that PDF. If it's a scan or a photo of a page, it needs text recognition (OCR) first."
        : 'That document has too little text in it.'
    );
  }
  return text;
}
