import { useEffect, useRef, useState } from 'react';
import { api } from './api';

const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function Conversations() {
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);          // cursor for "Load more"
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [moreLoading, setMoreLoading] = useState(false);

  const [selected, setSelected] = useState(null);  // conversation id
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const latest = useRef(0);                        // ignore answers to clicks we have moved past

  useEffect(() => {
    let live = true;
    api.get('/conversations')
      .then((d) => { if (live) { setItems(d.conversations); setNext(d.nextBefore); } })
      .catch((e) => live && setLoadError(e.message))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  async function loadMore() {
    setMoreLoading(true);
    try {
      const d = await api.get(`/conversations?before=${next}`);
      setItems((list) => [...list, ...d.conversations]);
      setNext(d.nextBefore);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setMoreLoading(false);
    }
  }

  async function open(id) {
    const ticket = ++latest.current;
    setSelected(id);
    setDetail(null);
    setDetailError('');
    setConfirming(false);
    setDeleteError('');
    try {
      const d = await api.get(`/conversations/${id}`);
      if (ticket === latest.current) setDetail(d);
    } catch (e) {
      if (ticket === latest.current) setDetailError(e.message);
    }
  }

  async function remove() {
    setDeleteError('');
    try {
      await api.del(`/conversations/${selected}`);
      setItems((list) => list.filter((c) => c.id !== selected));
      latest.current++;
      setSelected(null);
      setDetail(null);
      setConfirming(false);
    } catch (e) {
      setDeleteError(e.message);
    }
  }

  const showingDetail = selected !== null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight">Conversations</h1>
        <p className="text-[#6B6B6B] mt-1">See what visitors ask and how your bot answers. Use it to spot what to add to Knowledge.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        {/* list */}
        <div className={`rounded-2xl border border-[#E7E7E4] bg-[#FCFCFB] overflow-hidden ${showingDetail ? 'hidden lg:block' : ''}`}>
          <div className="px-5 py-4 border-b border-[#E7E7E4] text-sm font-semibold uppercase tracking-widest text-[#6B6B6B]">
            Recent chats
          </div>

          {loading ? (
            <p className="px-6 py-14 text-center text-[#6B6B6B]">Loading…</p>
          ) : loadError ? (
            <p role="alert" className="px-6 py-14 text-center text-[#ba1a1a]">{loadError}</p>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center text-[#6B6B6B]">
              <span className="material-symbols-outlined text-4xl mb-2">forum</span>
              <p className="font-medium text-black">No conversations yet</p>
              <p className="text-sm mt-1">When visitors chat with your bot, you’ll see them here.</p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#E7E7E4] max-h-[640px] overflow-y-auto">
                {items.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => open(c.id)}
                      className={`w-full text-left px-5 py-4 transition-colors ${selected === c.id ? 'bg-[#F3F2EF]' : 'hover:bg-[#F3F2EF]/60'}`}
                    >
                      <p className="text-sm font-medium truncate">{c.preview || '(no message)'}</p>
                      <p className="text-xs text-[#6B6B6B] mt-1">{c.messageCount} messages · {when(c.lastAt)}</p>
                    </button>
                  </li>
                ))}
              </ul>
              {next !== null && (
                <div className="p-4 border-t border-[#E7E7E4] text-center">
                  <button onClick={loadMore} disabled={moreLoading} className="rounded-full border border-[#747878] px-5 py-2 text-sm font-medium hover:bg-[#e5e2e1] transition-colors disabled:opacity-50">
                    {moreLoading ? 'Loading…' : 'Load more'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* transcript */}
        <div className={`rounded-2xl border border-[#E7E7E4] bg-[#FCFCFB] min-h-[320px] ${showingDetail ? '' : 'hidden lg:block'}`}>
          {!showingDetail ? (
            <div className="px-6 py-24 text-center text-[#6B6B6B]">Select a conversation to read it.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-[#E7E7E4]">
                <button onClick={() => setSelected(null)} className="lg:hidden material-symbols-outlined text-[#6B6B6B]" aria-label="Back to list">arrow_back</button>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-sm font-semibold">Conversation</p>
                  <p className="text-xs text-[#6B6B6B]">{detail ? `Started ${when(detail.startedAt)}` : ' '}</p>
                </div>
                {!confirming ? (
                  <button onClick={() => setConfirming(true)} className="text-sm text-[#6B6B6B] underline underline-offset-2 hover:text-[#ba1a1a]">Delete conversation</button>
                ) : (
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-[#93000a]">Delete this chat for good?</span>
                    <button onClick={remove} className="rounded-full bg-[#ba1a1a] text-white px-4 py-1.5 font-medium">Delete</button>
                    <button onClick={() => setConfirming(false)} className="font-medium underline underline-offset-2">Cancel</button>
                  </div>
                )}
              </div>
              {deleteError && <p role="alert" className="px-5 pt-3 text-sm text-[#ba1a1a]">{deleteError}</p>}

              {detailError ? (
                <p role="alert" className="px-6 py-14 text-center text-[#ba1a1a]">{detailError}</p>
              ) : !detail ? (
                <p className="px-6 py-14 text-center text-[#6B6B6B]">Loading…</p>
              ) : (
                <div className="p-5 flex flex-col gap-3 max-h-[640px] overflow-y-auto">
                  {detail.messages.map((m, i) => (
                    <div key={i} className={`max-w-[80%] ${m.role === 'user' ? 'self-end' : 'self-start'}`}>
                      <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        m.role === 'user' ? 'bg-black text-white rounded-tr-sm' : 'bg-[#F3F2EF] text-[#111] rounded-tl-sm'}`}>
                        {m.content}
                      </div>
                      <p className={`text-[11px] text-[#6B6B6B] mt-1 ${m.role === 'user' ? 'text-right' : ''}`}>
                        {m.role === 'user' ? 'Visitor' : 'Bot'} · {when(m.at)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
