export default function AppearanceField({ label, error, hint, children }) {
  return <div><label className="text-xs font-semibold uppercase tracking-widest text-[#6B6B6B] ml-1">{label}</label><div className="mt-2">{children}</div>{hint && !error && <p className="text-xs text-[#6B6B6B] mt-1.5 ml-1">{hint}</p>}{error && <p className="text-xs text-[#ba1a1a] mt-1.5 ml-1">{error}</p>}</div>
}
