export default function InfoCard({ icon, title, text, tone = '' }) {
  return <div className={`info-card ${tone}`}><span className="card-icon">{icon}</span><div><h3>{title}</h3><p>{text}</p></div></div>
}
