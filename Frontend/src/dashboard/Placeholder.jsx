// Temporary page for sections we'll build in the next steps.
export default function Placeholder({ title, text = 'This page is coming in the next step.' }) {
  return (
    <div>
      <h1 className="text-[32px] font-semibold tracking-tight">{title}</h1>
      <div className="mt-8 rounded-2xl border border-dashed border-[#c4c7c7] bg-[#FCFCFB] p-10 text-center text-[#6B6B6B]">
        {text}
      </div>
    </div>
  );
}
