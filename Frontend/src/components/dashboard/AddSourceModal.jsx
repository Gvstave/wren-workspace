import { useEffect, useState } from 'react'
import { ALLOWED_EXTENSIONS, MAX_FILE_MB, SOURCE_TYPES, validateSource } from '../../constants/knowledge'
import KnowledgeField from './KnowledgeField'

const inputClass = 'w-full bg-white/70 border border-[#E7E7E4] rounded-2xl px-4 py-3 text-[15px] focus:outline-none focus:border-black focus:ring-0'

export default function AddSourceModal({ type, onClose, onSave }) {
  const [value, setValue] = useState({ question: '', answer: '', title: '', content: '', url: '', file: null })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState('')
  const set = (key) => (event) => setValue((current) => ({ ...current, [key]: event.target.value }))

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateSource(type, value)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    setServerError('')
    try {
      await onSave(type, value)
      onClose()
    } catch (error) {
      setServerError(error.message || 'Could not save. Please try again.')
      setSaving(false)
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30" onMouseDown={onClose}>
    <form role="dialog" aria-modal="true" aria-label={`Add ${SOURCE_TYPES[type].label}`} onSubmit={submit} onMouseDown={(event) => event.stopPropagation()} noValidate className="w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-[2rem] border border-white/60 bg-[#F3F2EF] p-8 shadow-[0_48px_96px_-24px_rgba(0,0,0,0.3)] flex flex-col gap-5">
      <div className="flex items-center justify-between"><h2 className="text-[22px] font-semibold tracking-tight">Add {SOURCE_TYPES[type].label.toLowerCase()}</h2><button type="button" onClick={onClose} aria-label="Close" className="material-symbols-outlined text-[#6B6B6B] hover:text-black">close</button></div>
      {type === 'faq' && <><KnowledgeField label="Question" error={errors.question}><input autoFocus className={inputClass} value={value.question} onChange={set('question')} placeholder="Do you offer weekend bookings?" /></KnowledgeField><KnowledgeField label="Answer" error={errors.answer}><textarea className={inputClass} rows={5} value={value.answer} onChange={set('answer')} placeholder="Yes, we are open Saturdays 9am–2pm." /><p className="text-xs text-[#6B6B6B] mt-1.5 text-right">{value.answer.length} / 2000</p></KnowledgeField></>}
      {type === 'text' && <><KnowledgeField label="Title" error={errors.title}><input autoFocus className={inputClass} value={value.title} onChange={set('title')} placeholder="Pricing and packages" /></KnowledgeField><KnowledgeField label="Content" error={errors.content}><textarea className={inputClass} rows={8} value={value.content} onChange={set('content')} placeholder="Paste the information your bot should know..." /><p className="text-xs text-[#6B6B6B] mt-1.5 text-right">{value.content.length} / 10000</p></KnowledgeField></>}
      {type === 'url' && <KnowledgeField label="Page link" error={errors.url}><input autoFocus type="url" className={inputClass} value={value.url} onChange={set('url')} placeholder="https://yourwebsite.com/services" /><p className="text-xs text-[#6B6B6B] mt-1.5 ml-1">We read the text on this one page. Add other pages separately.</p></KnowledgeField>}
      {type === 'file' && <KnowledgeField label="File" error={errors.file}><label className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#c4c7c7] bg-white/50 px-4 py-8 text-center cursor-pointer hover:bg-white/80 transition-colors"><span className="material-symbols-outlined text-[#6B6B6B] text-3xl">upload_file</span><span className="text-sm font-medium">{value.file ? value.file.name : 'Click to choose a file'}</span><span className="text-xs text-[#6B6B6B]">PDF, DOCX or TXT, up to {MAX_FILE_MB} MB</span><input type="file" className="sr-only" accept={ALLOWED_EXTENSIONS.map((extension) => `.${extension}`).join(',')} onChange={(event) => setValue((current) => ({ ...current, file: event.target.files[0] || null }))} /></label></KnowledgeField>}
      {serverError && <p role="alert" className="text-sm text-[#ba1a1a]">{serverError}</p>}
      <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="rounded-full border border-[#747878] px-5 py-2.5 text-sm font-medium hover:bg-[#e5e2e1] transition-colors">Cancel</button><button type="submit" disabled={saving} className="rounded-full bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-opacity-90 transition-all disabled:opacity-60">{saving ? 'Saving...' : 'Add to knowledge'}</button></div>
    </form>
  </div>
}
