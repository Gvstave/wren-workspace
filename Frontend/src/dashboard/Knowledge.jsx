import { useState, useEffect } from 'react';
import { api } from './api';

const TYPES = {
  faq:  { label: 'FAQ',      icon: 'quiz',        hint: 'A question and its answer' },
  text: { label: 'Text',     icon: 'notes',       hint: 'Paste any information' },
  url:  { label: 'Web page', icon: 'language',    hint: 'Import from a link' },
  file: { label: 'Document', icon: 'description', hint: 'PDF, Word or TXT' },
};
const MAX_FILE_MB = 5;
const ALLOWED_EXT = ['pdf', 'docx', 'txt'];

const STATUS = {
  processing: 'bg-amber-100 text-amber-800',
  ready: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-[#ffdad6] text-[#93000a]',
};

/* ---------- validation ---------- */
function validate(type, v) {
  const e = {};
  if (type === 'faq') {
    if (v.question.trim().length < 5) e.question = 'Enter the question (at least 5 characters).';
    if (v.answer.trim().length < 5) e.answer = 'Enter the answer.';
    if (v.answer.length > 2000) e.answer = 'Keep answers under 2,000 characters.';
  }
  if (type === 'text') {
    if (v.title.trim().length < 2) e.title = 'Give this a short title.';
    if (v.content.trim().length < 20) e.content = 'Add a little more detail (at least 20 characters).';
    if (v.content.length > 10000) e.content = 'Keep it under 10,000 characters, or split it into two sources.';
  }
  if (type === 'url') {
    try {
      const u = new URL(v.url.trim());
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
    } catch {
      e.url = 'Enter a full link starting with https://';
    }
  }
  if (type === 'file') {
    if (!v.file) e.file = 'Choose a file to upload.';
    else {
      const ext = v.file.name.split('.').pop().toLowerCase();
      if (!ALLOWED_EXT.includes(ext)) e.file = 'Upload a PDF, a Word (.docx) document or a .txt file.';
      else if (v.file.size > MAX_FILE_MB * 1024 * 1024) e.file = `Files must be under ${MAX_FILE_MB} MB.`;
    }
  }
  return e;
}

/* ---------- small pieces ---------- */
function Field({ label, error, children }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-widest text-[#6B6B6B] ml-1">{label}</label>
      <div className="mt-2">{children}</div>
      {error && <p className="text-xs text-[#ba1a1a] mt-1.5 ml-1">{error}</p>}
    </div>
  );
}
const inputCls = 'w-full bg-white/70 border border-[#E7E7E4] rounded-2xl px-4 py-3 text-[15px] focus:outline-none focus:border-black focus:ring-0';

/* ---------- add-source modal ---------- */
function AddSourceModal({ type, onClose, onSave }) {
  const [v, setV] = useState({ question: '', answer: '', title: '', content: '', url: '', file: null });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    const errs = validate(type, v);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setServerError('');
    try {
      await onSave(type, v);
      onClose();
    } catch (err) {
      setServerError(err.message || 'Could not save. Please try again.');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30" onMouseDown={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`Add ${TYPES[type].label}`}
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        noValidate
        className="w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-[2rem] border border-white/60 bg-[#F3F2EF] p-8 shadow-[0_48px_96px_-24px_rgba(0,0,0,0.3)] flex flex-col gap-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-semibold tracking-tight">Add {TYPES[type].label.toLowerCase()}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="material-symbols-outlined text-[#6B6B6B] hover:text-black">close</button>
        </div>

        {type === 'faq' && (<>
          <Field label="Question" error={errors.question}>
            <input autoFocus className={inputCls} value={v.question} onChange={set('question')} placeholder="Do you offer weekend bookings?" />
          </Field>
          <Field label="Answer" error={errors.answer}>
            <textarea className={inputCls} rows={5} value={v.answer} onChange={set('answer')} placeholder="Yes, we are open Saturdays 9am–2pm." />
            <p className="text-xs text-[#6B6B6B] mt-1.5 text-right">{v.answer.length} / 2000</p>
          </Field>
        </>)}

        {type === 'text' && (<>
          <Field label="Title" error={errors.title}>
            <input autoFocus className={inputCls} value={v.title} onChange={set('title')} placeholder="Pricing and packages" />
          </Field>
          <Field label="Content" error={errors.content}>
            <textarea className={inputCls} rows={8} value={v.content} onChange={set('content')} placeholder="Paste the information your bot should know…" />
            <p className="text-xs text-[#6B6B6B] mt-1.5 text-right">{v.content.length} / 10000</p>
          </Field>
        </>)}

        {type === 'url' && (
          <Field label="Page link" error={errors.url}>
            <input autoFocus type="url" className={inputCls} value={v.url} onChange={set('url')} placeholder="https://yourwebsite.com/services" />
            <p className="text-xs text-[#6B6B6B] mt-1.5 ml-1">We read the text on this one page. Add other pages separately.</p>
          </Field>
        )}

        {type === 'file' && (
          <Field label="File" error={errors.file}>
            <label className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#c4c7c7] bg-white/50 px-4 py-8 text-center cursor-pointer hover:bg-white/80 transition-colors">
              <span className="material-symbols-outlined text-[#6B6B6B] text-3xl">upload_file</span>
              <span className="text-sm font-medium">{v.file ? v.file.name : 'Click to choose a file'}</span>
              <span className="text-xs text-[#6B6B6B]">PDF, Word (.docx) or .txt, up to {MAX_FILE_MB} MB</span>
              <input type="file" className="sr-only" accept=".pdf,.docx,.txt"
                onChange={(e) => setV((s) => ({ ...s, file: e.target.files[0] || null }))} />
            </label>
          </Field>
        )}

        {serverError && <p role="alert" className="text-sm text-[#ba1a1a]">{serverError}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="rounded-full border border-[#747878] px-5 py-2.5 text-sm font-medium hover:bg-[#e5e2e1] transition-colors">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-full bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-opacity-90 transition-all disabled:opacity-60">
            {saving ? 'Adding…' : 'Add to knowledge'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ---------- page ---------- */
export default function Knowledge() {
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [adding, setAdding] = useState(null);   // 'faq' | 'text' | 'url' | 'file' | null
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let live = true;
    api.get('/knowledge')
      .then((d) => live && setSources(d.sources))
      .catch((e) => live && setLoadError(e.message))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  // Errors thrown here are shown inside the modal (for example "That address is not allowed.").
  async function addSource(type, v) {
    let body;
    if (type === 'faq') body = { type, question: v.question, answer: v.answer };
    else if (type === 'text') body = { type, title: v.title, content: v.content };
    else if (type === 'url') body = { type, url: v.url };
    else {
      body = new FormData();
      body.append('type', 'file');
      body.append('file', v.file);
    }
    const { source } = await api.post('/knowledge', body);
    setSources((s) => [source, ...s]);
  }

  async function removeSource(id) {
    setDeleteError('');
    try {
      await api.del(`/knowledge/${id}`);
      setSources((s) => s.filter((x) => x.id !== id));
    } catch (e) {
      setDeleteError(e.message);
    } finally {
      setDeleting(null);
    }
  }

  const ready = sources.filter((s) => s.status === 'ready').length;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight">Knowledge</h1>
        <p className="text-[#6B6B6B] mt-1">Everything your bot knows comes from here. It answers only from these sources.</p>
      </div>

      {/* add cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Object.entries(TYPES).map(([key, t]) => (
          <button
            key={key}
            onClick={() => setAdding(key)}
            className="text-left rounded-xl border border-[#E7E7E4] bg-[#F3F2EF] p-5 flex flex-col gap-3 hover:bg-[#e5e2e1]/60 transition-colors"
          >
            <span className="material-symbols-outlined text-black">{t.icon}</span>
            <span>
              <span className="block font-medium text-sm">{t.label}</span>
              <span className="block text-xs text-[#6B6B6B] mt-0.5">{t.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {/* list */}
      <div className="rounded-2xl border border-[#E7E7E4] bg-[#FCFCFB]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E7E4]">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-[#6B6B6B]">Your sources</h2>
          <span className="text-sm text-[#6B6B6B]">{sources.length} total · {ready} ready</span>
        </div>

        {deleteError && <p role="alert" className="px-6 pt-4 text-sm text-[#ba1a1a]">{deleteError}</p>}

        {loading ? (
          <p className="px-6 py-14 text-center text-[#6B6B6B]">Loading…</p>
        ) : loadError ? (
          <p role="alert" className="px-6 py-14 text-center text-[#ba1a1a]">{loadError}</p>
        ) : sources.length === 0 ? (
          <div className="px-6 py-14 text-center text-[#6B6B6B]">
            <span className="material-symbols-outlined text-4xl mb-2">school</span>
            <p className="font-medium text-black">Nothing here yet</p>
            <p className="text-sm mt-1">Start with a few FAQs, or import your services page.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E7E7E4]">
            {sources.map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-6 py-4">
                <span className="material-symbols-outlined text-[#6B6B6B]">{TYPES[s.type].icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{s.title}</p>
                  <p className="text-xs text-[#6B6B6B]">{TYPES[s.type].label} · Added {new Date(s.added).toLocaleDateString()}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${STATUS[s.status]}`}>{s.status}</span>
                {deleting === s.id ? (
                  <div className="flex items-center gap-2 text-sm">
                    <button onClick={() => removeSource(s.id)} className="font-medium text-[#ba1a1a]">Delete</button>
                    <button onClick={() => setDeleting(null)} className="text-[#6B6B6B]">Cancel</button>
                  </div>
                ) : (
                  <button onClick={() => setDeleting(s.id)} aria-label={`Delete ${s.title}`} className="material-symbols-outlined text-[#6B6B6B] hover:text-[#ba1a1a]">delete</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {adding && <AddSourceModal type={adding} onClose={() => setAdding(null)} onSave={addSource} />}
    </div>
  );
}
