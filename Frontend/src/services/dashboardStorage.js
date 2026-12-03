import { DEFAULT_APPEARANCE } from '../constants/appearance'

const KEYS = {
  appearance: 'wren.appearance',
  knowledge: 'wren.knowledge',
  apiKey: 'wren.api-key',
}

function read(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch (error) {
    throw new Error(`Could not read saved dashboard data: ${error.message}`)
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    throw new Error(`Could not save dashboard data: ${error.message}`)
  }
}

export function loadAppearance() {
  return read(KEYS.appearance, DEFAULT_APPEARANCE)
}

export function saveAppearance(value) {
  write(KEYS.appearance, value)
  return value
}

export function loadKnowledge() {
  return read(KEYS.knowledge, [])
}

export function saveKnowledge(value) {
  write(KEYS.knowledge, value)
  return value
}

export function loadApiKey() {
  const stored = read(KEYS.apiKey, null)
  if (stored) return stored
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  const key = `pk_live_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
  write(KEYS.apiKey, key)
  return key
}

export function regenerateApiKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  const key = `pk_live_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
  write(KEYS.apiKey, key)
  return key
}
