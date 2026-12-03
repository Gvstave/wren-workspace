import { useState } from 'react';
import { Link } from 'react-router-dom';
import useCopy from './useCopy';
import { loadApiKey, regenerateApiKey } from '../services/dashboardStorage';

const stats = [
  { label: 'Conversations', value: '0', icon: 'forum' },
  { label: 'Leads captured', value: '0', icon: 'person_add' },
  { label: 'Knowledge sources', value: '0', icon: 'description' },
];
const setup = [
  { label: 'Add what your bot should know', to: '/dashboard/knowledge', done: false },
  { label: 'Match your brand colors and greeting', to: '/dashboard/appearance', done: false },
  { label: 'Paste the snippet on your website', to: null, done: false },
];

function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl border border-[#E7E7E4] bg-[#FCFCFB] p-6 ${className}`}>{children}</div>
  );
}

export default function Overview() {
  const [initial] = useState(() => {
    try { return { key: loadApiKey(), error: '' } }
    catch (error) { return { key: '', error: error.message } }
  });
  const [apiKey, setApiKey] = useState(initial.key);
  const [reveal, setReveal] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(initial.error);
  const [keyCopied, copyKey, keyCopyError] = useCopy();
  const [snipCopied, copySnippet, snippetCopyError] = useCopy();

  const masked = apiKey.slice(0, 8) + '•'.repeat(16) + apiKey.slice(-4);
  const snippet = `<script\n  src="https://cdn.wren.app/widget.js"\n  data-key="${apiKey}"\n  async></script>`;

  function regenerate() {
    try {
      setApiKey(regenerateApiKey());
      setConfirming(false);
      setReveal(true);
      setError('');
    } catch (regenerateError) {
      setError(regenerateError.message);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight">Welcome to Wren</h1>
        <p className="text-[#6B6B6B] mt-1">Get your bot live in three steps.</p>
      </div>
      {error && <p role="alert" className="text-sm text-[#ba1a1a]">{error}</p>}
      {(keyCopyError || snippetCopyError) && <p role="alert" className="text-sm text-[#ba1a1a]">{keyCopyError || snippetCopyError}</p>}

      {/* Setup checklist */}
      <Card>
        <h2 className="text-sm font-semibold uppercase tracking-widest text-[#6B6B6B] mb-4">Setup</h2>
        <ul className="flex flex-col gap-3">
          {setup.map((s, i) => (
            <li key={s.label} className="flex items-center gap-3">
              <span
                className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-semibold ${
                  s.done ? 'bg-black text-white border-black' : 'border-[#c4c7c7] text-[#6B6B6B]'
                }`}
              >
                {s.done ? <span className="material-symbols-outlined text-sm">check</span> : i + 1}
              </span>
              {s.to ? (
                <Link to={s.to} className="text-sm font-medium hover:underline underline-offset-2">{s.label}</Link>
              ) : (
                <span className="text-sm font-medium">{s.label}</span>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {/* API key */}
      <Card>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-[20px] font-semibold">Your API key</h2>
            <p className="text-sm text-[#6B6B6B] mt-1">
              This key is public by design: it identifies your bot. Limit where it works under Settings → Allowed domains.
            </p>
          </div>
          <span className="material-symbols-outlined text-[#6B6B6B]">key</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <code className="flex-1 min-w-[260px] rounded-full bg-[#F3F2EF] border border-[#E7E7E4] px-5 py-3 text-sm font-mono overflow-x-auto whitespace-nowrap">
            {reveal ? apiKey || 'Loading...' : masked}
          </code>
          <button onClick={() => setReveal((r) => !r)} className="rounded-full border border-[#747878] px-4 py-2.5 text-sm font-medium hover:bg-[#e5e2e1] transition-colors">
            {reveal ? 'Hide' : 'Show'}
          </button>
          <button onClick={() => copyKey(apiKey)} className="rounded-full bg-black text-white px-4 py-2.5 text-sm font-medium hover:bg-opacity-90 transition-all">
            {keyCopied ? 'Copied!' : 'Copy'}
          </button>
        </div>

        <div className="mt-4 text-sm">
          {!confirming ? (
            <button onClick={() => setConfirming(true)} className="text-[#6B6B6B] underline underline-offset-2 hover:text-black">
              Regenerate key
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#ffdad6] text-[#93000a] px-4 py-3">
              <span className="flex-1 min-w-[220px]">The old key stops working immediately on every site using it.</span>
              <button onClick={regenerate} className="rounded-full bg-[#ba1a1a] text-white px-4 py-1.5 font-medium">Regenerate</button>
              <button onClick={() => setConfirming(false)} className="font-medium underline underline-offset-2">Cancel</button>
            </div>
          )}
        </div>
      </Card>

      {/* Install snippet */}
      <Card>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-[20px] font-semibold">Install on your website</h2>
            <p className="text-sm text-[#6B6B6B] mt-1">Paste this just before the closing &lt;/body&gt; tag on every page.</p>
          </div>
          <button onClick={() => copySnippet(snippet)} className="rounded-full bg-black text-white px-4 py-2.5 text-sm font-medium whitespace-nowrap hover:bg-opacity-90 transition-all">
            {snipCopied ? 'Copied!' : 'Copy snippet'}
          </button>
        </div>
        <pre className="bg-black text-[#e5e2e1] rounded-2xl p-5 text-[13px] leading-relaxed overflow-x-auto font-mono">{snippet}</pre>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-[#E7E7E4] bg-[#F3F2EF] p-5 flex flex-col gap-3">
            <span className="material-symbols-outlined text-black">{s.icon}</span>
            <div>
              <p className="text-[28px] font-semibold leading-none">{s.value}</p>
              <p className="text-sm text-[#6B6B6B] mt-1">{s.label}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
