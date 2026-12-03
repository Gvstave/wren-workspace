import { useState } from 'react'

export default function ProductPreview() {
  const [tab, setTab] = useState('Dashboard')
  return <section className="container preview-section"><div className="preview-panel">
    <div className="preview-toolbar"><div className="pills">{['Dashboard', 'Widget', 'API'].map(item =>
      <button className={tab === item ? 'active' : ''} key={item} onClick={() => setTab(item)}>{item}</button>)}</div><div className="live"><i />Live preview</div></div>
    <div className="orbs" aria-hidden="true" /><div className="chat-card">
      <div className="chat-header"><b>✦</b><div><strong>Your business assistant</strong><small>Replies instantly</small></div></div>
      <div className="bubble">Hi! Ask me about our services, prices or opening hours.</div><div className="bubble sent">Do you take weekend bookings?</div><div className="bubble">Yes, Saturdays 9am–2pm. Want me to book you in?</div>
    </div>
    <div className="preview-footer"><div><b>Install in minutes</b><span>Train on your content</span><span>Lead capture</span><span>Human handoff</span><span>Analytics</span></div><a className="button button-dark small" href="/auth#signup">Sign up</a></div>
  </div></section>
}
