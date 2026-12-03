import Logo from './Logo'

export default function Nav() {
  return <nav className="nav"><div className="container nav-inner">
    <div className="nav-left"><Logo /><div className="nav-links">
      <a href="#dashboard">Dashboard</a><a href="#widget">Widget</a><a href="#install">API</a><a href="#install">Docs</a><a href="#top">Pricing</a>
    </div></div>
    <div className="nav-actions"><a className="muted-link desktop-only" href="/auth#login">Log in</a><a className="button button-dark small" href="/auth#signup">Sign up</a></div>
  </div></nav>
}
