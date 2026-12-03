export default function Field({ label, error, children }) {
  return <div className="field-group">{label && <label>{label}</label>}{children}{error && <small className="error">{error}</small>}</div>
}
