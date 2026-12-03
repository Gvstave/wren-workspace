import { useEffect, useState } from 'react';
import { api } from './api';

const SWATCHES = ['#000000', '#4f46e5', '#059669', '#e11d48', '#0284c7', '#d97706'];

/* black or white text, whichever is readable on the chosen color */
function readableOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#000000' : '#ffffff';
}
const isHex = (c) => /^#[0-9a-fA-F]{6}$/.test(c);

function validate(d) {
  const e = {};
  if (d.name.trim().length < 2 || d.name.length > 30) e.name = 'Use 2 to 30 characters.';
  if (d.greeting.trim().length < 5) e.greeting = 'Write a short greeting.';
  if (d.greeting.length > 160) e.greeting = 'Keep it under 160 characters.';
  if (!isHex(d.color)) e.color = 'Use a color like #4f46e5.';
  if (d.suggestions.some((s) => s.length > 60)) e.suggestions = 'Keep each suggestion under 60 characters.';
  if (d.privacyUrl && !/^https:\/\/\S+$/.test(d.privacyUrl.trim())) e.privacyUrl = 'Enter a full https:// link, or leave it empty.';
  return e;
}

const inputCls = 'w-full bg-white/70 border border-[#E7E7E4] rounded-2xl px-4 py-3 text-[15px] focus:outline-none focus:border-black focus:ring-0';

function Field({ label, error, hint, children }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-widest text-[#6B6B6B] ml-1">{label}</label>
      <div className="mt-2">{children}</div>
      {hint && !error && <p className="text-xs text-[#6B6B6B] mt-1.5 ml-1">{hint}</p>}
      {error && <p className="text-xs text-[#ba1a1a] mt-1.5 ml-1">{error}</p>}
    </div>
  );
}

/* ---------- live preview ---------- */
function Preview({ d }) {
  const color = isHex(d.color) ? d.color : '#000000';
  const fg = readableOn(color);
  const chips = d.suggestions.map((s) => s.trim()).filter(Boolean);
  const right = d.position === 'right';

  return (
    <div className="relative rounded-3xl border border-[#E7E7E4] bg-[#F3F2EF] overflow-hidden h-[560px]">
      {/* fake browser bar + page */}
      <div className="flex items-center gap-1.5 px-4 py-3 border-b border-[#E7E7E4] bg-[#FCFCFB]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#e5e2e1]" /><span className="w-2.5 h-2.5 rounded-full bg-[#e5e2e1]" /><span className="w-2.5 h-2.5 rounded-full bg-[#e5e2e1]" />
        <span className="ml-3 h-5 flex-1 rounded-full bg-[#F3F2EF]" />
      </div>
      <div className="p-6 flex flex-col gap-3 opacity-60">
        <div className="h-6 w-2/5 rounded-full bg-[#e5e2e1]" />
        <div className="h-3 w-4/5 rounded-full bg-[#e5e2e1]" />
        <div className="h-3 w-3/5 rounded-full bg-[#e5e2e1]" />
        <div className="h-24 w-full rounded-2xl bg-[#e5e2e1] mt-3" />
      </div>

      {/* widget */}
      <div className={`absolute bottom-4 ${right ? 'right-4 items-end' : 'left-4 items-start'} flex flex-col gap-3`}>
        <div className="w-[290px] rounded-2xl bg-white shadow-[0_16px_48px_-12px_rgba(0,0,0,0.25)] border border-[#E7E7E4] overflow-hidden flex flex-col">
          <div className="px-4 py-3 flex items-center gap-3" style={{ background: color, color: fg }}>
            <span className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: fg + '22' }}>
              <span className="material-symbols-outlined text-[18px]">smart_toy</span>
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate leading-tight">{d.name || 'Your bot'}</p>
              <p className="text-[11px] opacity-80">Online now</p>
            </div>
          </div>

          <div className="p-4 flex flex-col gap-2.5 text-[13px] bg-[#FCFCFB] min-h-[190px]">
            <div className="self-start max-w-[85%] rounded-2xl rounded-tl-sm bg-[#F3F2EF] px-3.5 py-2">{d.greeting || 'Your greeting appears here.'}</div>
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1">
                {chips.map((c, i) => (
                  <span key={i} className="rounded-full border px-3 py-1 text-xs" style={{ borderColor: color, color }}>{c}</span>
                ))}
              </div>
            )}
          </div>

          <p className="px-3 py-1.5 text-center text-[10px] text-[#6B6B6B] bg-white border-t border-[#E7E7E4]">
            Chats are saved to help improve this assistant.{d.privacyUrl.trim() && <span className="underline"> Privacy policy</span>}
          </p>
          <div className="px-3 py-2.5 border-t border-[#E7E7E4] flex items-center gap-2 bg-white">
            <span className="flex-1 rounded-full bg-[#F3F2EF] px-3 py-1.5 text-xs text-[#6B6B6B]">Type your message…</span>
            <span className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: color, color: fg }}>
              <span className="material-symbols-outlined text-[16px]">arrow_upward</span>
            </span>
          </div>
          {d.branding && <p className="text-center text-[10px] text-[#6B6B6B] pb-2 bg-white">Powered by Wren</p>}
        </div>

        <span className="w-12 h-12 rounded-full shadow-lg flex items-center justify-center" style={{ background: color, color: fg }}>
          <span className="material-symbols-outlined">chat_bubble</span>
        </span>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
export default function Appearance() {
  const [saved, setSaved] = useState(null);   // what the server has
  const [d, setD] = useState(null);           // what is on screen
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/bot/appearance')
      .then((a) => { setSaved(a); setD(a); })
      .catch((e) => setLoadError(e.message));
  }, []);

  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const set = (k, v) => { setD((s) => ({ ...s, [k]: v })); setMsg(''); };
  const setSuggestion = (i, v) => set('suggestions', d.suggestions.map((s, j) => (j === i ? v : s)));

  async function save(e) {
    e.preventDefault();
    const errs = validate(d);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await api.put('/bot/appearance', d);
      setSaved(d);
      setMsg('Saved. Changes reach your site within a minute.');
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <p role="alert" className="text-[#ba1a1a]">{loadError}</p>;
  if (!d) return <p className="text-[#6B6B6B]">Loading…</p>;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight">Appearance</h1>
        <p className="text-[#6B6B6B] mt-1">Make the chat look and sound like your business. The preview updates as you type.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
        <form onSubmit={save} noValidate className="rounded-2xl border border-[#E7E7E4] bg-[#FCFCFB] p-6 flex flex-col gap-6">
          <Field label="Bot name" error={errors.name}>
            <input className={inputCls} value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={40} />
          </Field>

          <Field label="Greeting" error={errors.greeting}>
            <textarea className={inputCls} rows={3} value={d.greeting} onChange={(e) => set('greeting', e.target.value)} />
            <p className="text-xs text-[#6B6B6B] mt-1.5 text-right">{d.greeting.length} / 160</p>
          </Field>

          <Field label="Suggested questions" error={errors.suggestions} hint="Optional quick-reply buttons. Leave blank to hide.">
            <div className="flex flex-col gap-2">
              {d.suggestions.map((s, i) => (
                <input key={i} className={inputCls} value={s} placeholder={`Suggestion ${i + 1}`} onChange={(e) => setSuggestion(i, e.target.value)} />
              ))}
            </div>
          </Field>

          <Field label="Accent color" error={errors.color}>
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map((c) => (
                <button
                  type="button" key={c} onClick={() => set('color', c)} aria-label={`Use ${c}`}
                  className={`w-8 h-8 rounded-full border-2 ${d.color.toLowerCase() === c ? 'border-black' : 'border-white shadow-sm'}`}
                  style={{ background: c }}
                />
              ))}
              <input
                type="color" aria-label="Pick a color" value={isHex(d.color) ? d.color : '#000000'}
                onChange={(e) => set('color', e.target.value)} className="w-8 h-8 rounded-full border-0 bg-transparent p-0 cursor-pointer"
              />
              <input className={`${inputCls} !w-32 !py-2 font-mono`} value={d.color} onChange={(e) => set('color', e.target.value)} maxLength={7} />
            </div>
          </Field>

          <Field label="Position">
            <div className="inline-flex bg-[#f7f3f2] p-1 rounded-full border border-[#E7E7E4]">
              {['left', 'right'].map((p) => (
                <button
                  type="button" key={p} onClick={() => set('position', p)}
                  className={`px-5 py-2 rounded-full text-sm font-medium capitalize transition-colors ${
                    d.position === p ? 'bg-[#fdf8f8] text-black shadow-sm' : 'text-[#6B6B6B] hover:text-black'
                  }`}
                >
                  Bottom {p}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Privacy policy link (optional)" error={errors.privacyUrl}
            hint="Visitors always see “Chats are saved to help improve this assistant.” Add your privacy policy page so they can read more.">
            <input className={inputCls} value={d.privacyUrl} onChange={(e) => set('privacyUrl', e.target.value)} placeholder="https://yourwebsite.com/privacy" />
          </Field>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm font-medium">Show “Powered by Wren”</span>
            <input type="checkbox" checked={d.branding} onChange={(e) => set('branding', e.target.checked)} className="rounded border-zinc-300 text-black focus:ring-black" />
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E7E7E4]">
            <span className="flex-1 min-w-[160px] text-sm" role="status">
              {msg ? <span className={msg.startsWith('Saved') ? 'text-emerald-700' : 'text-[#ba1a1a]'}>{msg}</span>
                   : dirty ? <span className="text-[#6B6B6B]">Unsaved changes</span> : null}
            </span>
            <button type="button" disabled={!dirty} onClick={() => { setD(saved); setErrors({}); setMsg(''); }}
              className="rounded-full border border-[#747878] px-5 py-2.5 text-sm font-medium hover:bg-[#e5e2e1] transition-colors disabled:opacity-40">
              Reset
            </button>
            <button type="submit" disabled={!dirty || saving}
              className="rounded-full bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-opacity-90 transition-all disabled:opacity-40">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>

        <div className="xl:sticky xl:top-[96px]">
          <Preview d={d} />
        </div>
      </div>
    </div>
  );
}
