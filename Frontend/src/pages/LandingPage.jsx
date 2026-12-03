import Logo from '../components/Logo'
import Nav from '../components/Nav'
import ProductPreview from '../components/ProductPreview'
import InstallSection from '../components/InstallSection'
import InfoCard from '../components/InfoCard'
import Module from '../components/Module'

export default function LandingPage() {
  return <div id="top" className="site"><Nav /><main>
    <section className="container hero"><div><h1>Give your website a voice that answers</h1><div className="hero-actions"><a className="button button-dark" href="/auth#signup">Get your API key</a><a className="button button-outline" href="#install">See how it works</a></div></div><p>Add one line of code to your site, teach the bot about your business in a simple dashboard, and let it answer visitors, capture leads and hand off to you when it matters.</p></section>
    <ProductPreview />
    <section className="trust"><b>BUILT FOR BUSINESSES, STUDIOS AND PORTFOLIO SITES</b><div>{['◈ Nexus', '✦ Lumina', '▧ Stack', '◇ Quanta', '⬡ Orbital', '◌ Scalar'].map(x => <span key={x}>{x}</span>)}</div></section>
    <InstallSection />
    <Module id="dashboard" label="Dashboard" title="Teach, tune & track in one place" text="Everything your bot knows lives in your dashboard. Update an answer once and every page of your site is instantly up to date."><div className="two-cards"><InfoCard title="Knowledge Base" text="Add text, PDFs, FAQs and website links. The bot learns them and cites nothing it wasn't given." tone="rainbow" /><InfoCard icon="☷" title="Conversation Log" text="Read every chat, see what visitors really ask and fix gaps in what the bot knows." /></div><div className="quick-links">{['▤ Documents', '◎ Web pages', '◉ Branding', '♙ Lead capture'].map(x => <span key={x}>{x}</span>)}</div></Module>
    <Module id="widget" label="Widget" title="A chat that sounds like you, & acts for you" text="Match your colors and tone, answer in seconds, collect contact details and pass the conversation to a person when needed."><div className="two-cards widget-cards"><div className="widget-card"><span>Smart answers</span><div className="conversation"><p>✦ Hello! How can I help you today?</p><p className="sent">What are your prices for a website? ◉</p></div></div><div className="widget-card analytics"><span>Analytics</span><div><h3>Know what visitors want</h3><p>See top questions, busy hours and new leads so your site works harder for you.</p></div></div></div></Module>
    <section className="signoff"><h2>Your website, always ready to answer</h2><a className="button button-dark" href="/auth#signup">Get started</a><a className="button button-outline" href="#top">Talk to us</a></section>
  </main><footer><div className="container"><Logo /><span>© 2026 Wren. Answers, on every page.</span><div><a href="#top">Twitter</a><a href="#top">GitHub</a><a href="#top">Terms</a><a href="#top">Privacy</a></div></div></footer></div>
}
