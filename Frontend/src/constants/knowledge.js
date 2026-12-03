export const SOURCE_TYPES = {
  faq: { label: 'FAQ', icon: 'quiz', hint: 'A question and its answer' },
  text: { label: 'Text', icon: 'notes', hint: 'Paste any information' },
  url: { label: 'Web page', icon: 'language', hint: 'Import from a link' },
  file: { label: 'Document', icon: 'description', hint: 'PDF, DOCX or TXT' },
}

export const SOURCE_STATUS = {
  processing: 'bg-amber-100 text-amber-800',
  ready: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-[#ffdad6] text-[#93000a]',
}

export const MAX_FILE_MB = 5
export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt']

export function validateSource(type, value) {
  const errors = {}
  if (type === 'faq') {
    if (value.question.trim().length < 5) errors.question = 'Enter the question (at least 5 characters).'
    if (value.answer.trim().length < 5) errors.answer = 'Enter the answer.'
    if (value.answer.length > 2000) errors.answer = 'Keep answers under 2,000 characters.'
  }
  if (type === 'text') {
    if (value.title.trim().length < 2) errors.title = 'Give this a short title.'
    if (value.content.trim().length < 20) errors.content = 'Add a little more detail (at least 20 characters).'
    if (value.content.length > 10000) errors.content = 'Keep it under 10,000 characters, or split it into two sources.'
  }
  if (type === 'url') {
    try {
      const url = new URL(value.url.trim())
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol')
    } catch {
      errors.url = 'Enter a full link starting with https://'
    }
  }
  if (type === 'file') {
    if (!value.file) errors.file = 'Choose a file to upload.'
    else {
      const extension = value.file.name.split('.').pop().toLowerCase()
      if (!ALLOWED_EXTENSIONS.includes(extension)) errors.file = 'Only PDF, DOCX and TXT files are supported.'
      else if (value.file.size > MAX_FILE_MB * 1024 * 1024) errors.file = `Files must be under ${MAX_FILE_MB} MB.`
    }
  }
  return errors
}
