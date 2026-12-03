// Runs inside a worker thread so a hostile or broken file can only hurt this one short-lived thread.
import { parentPort, workerData } from 'node:worker_threads';

const MAX_PAGES = 100;

async function run({ kind, buffer }) {
  if (kind === 'pdf') {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    if (pdf.numPages > MAX_PAGES) return { error: `That PDF has ${pdf.numPages} pages. The limit is ${MAX_PAGES}.` };
    const { text } = await extractText(pdf, { mergePages: true });
    return { text };
  }
  if (kind === 'docx') {
    const mammoth = (await import('mammoth')).default;
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
    return { text: value };
  }
  return { error: 'Unsupported file type.' };
}

run(workerData)
  .then((result) => parentPort.postMessage(result))
  .catch(() => parentPort.postMessage({ error: 'We could not read that file. It may be damaged or password-protected.' }));
