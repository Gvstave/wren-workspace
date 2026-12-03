export const DEFAULT_APPEARANCE = {
  name: 'Wren Assistant',
  greeting: 'Hi! Ask me anything about our services, prices or opening hours.',
  color: '#000000',
  position: 'right',
  suggestions: ['What are your prices?', 'Where are you located?', ''],
  branding: true,
}

export const APPEARANCE_SWATCHES = ['#000000', '#4f46e5', '#059669', '#e11d48', '#0284c7', '#d97706']

export function isHex(color) {
  return /^#[0-9a-fA-F]{6}$/.test(color)
}

export function readableOn(hex) {
  const number = parseInt(hex.slice(1), 16)
  const luminance = (0.299 * (number >> 16) + 0.587 * ((number >> 8) & 255) + 0.114 * (number & 255)) / 255
  return luminance > 0.6 ? '#000000' : '#ffffff'
}

export function validateAppearance(data) {
  const errors = {}
  if (data.name.trim().length < 2 || data.name.length > 30) errors.name = 'Use 2 to 30 characters.'
  if (data.greeting.trim().length < 5) errors.greeting = 'Write a short greeting.'
  if (data.greeting.length > 160) errors.greeting = 'Keep it under 160 characters.'
  if (!isHex(data.color)) errors.color = 'Use a color like #4f46e5.'
  if (data.suggestions.some((suggestion) => suggestion.length > 60)) errors.suggestions = 'Keep each suggestion under 60 characters.'
  return errors
}
