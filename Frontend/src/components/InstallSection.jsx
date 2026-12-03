import { useState } from 'react'
import InfoCard from './InfoCard'

const snippet = `<script
  src="https://cdn.wren.app/widget.js"
  data-key="pk_live_your_api_key"
  async></script>`

export default function InstallSection() {
  const [copied, setCopied] = useState(false)
  async function copySnippet() {
    try { await navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 1500) }
    catch { setCopied(false) }
  }
  return <section id="install" className="container section"><div className="section-intro"><h2>Two steps. One smart assistant.</h2><p>Paste a single snippet on your site, then use the dashboard to tell the bot everything it should know.</p></div>
    <div className="two-cards"><InfoCard icon="⌕" title="1. Add your API key" text="Sign up, copy your key and drop one script tag into any website, whatever it is built with." tone="purple" /><InfoCard icon="✦" title="2. Teach it your business" text="Add FAQs, documents and pages in the dashboard. The bot answers only from what you give it." tone="green" /></div>
    <div className="snippet-wrap"><div className="snippet-card"><div className="snippet-top"><div><small>QUICK INSTALL</small><b>Paste before &lt;/body&gt;</b></div><span className="ready">● READY</span></div><pre>{snippet}</pre><div className="stats"><span><small>SETUP</small><b>5 <em>min</em></b></span><span><small>CODE</small><b>1 <em>line</em></b></span><span><small>AVAILABLE</small><b>24/7</b></span></div><div className="snippet-bottom"><span>Works with any site or CMS</span><button className="button button-dark small" onClick={copySnippet}>{copied ? 'Copied!' : 'Copy snippet'}</button></div></div></div>
  </section>
}
