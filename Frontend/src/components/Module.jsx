import SectionLabel from './SectionLabel'

export default function Module({ id, label, title, text, children }) {
  return <section id={id} className="container section"><SectionLabel>{label}</SectionLabel><div className="module-heading"><h2>{title}</h2><p>{text}</p></div>{children}</section>
}
