import { z } from 'zod';
import { db } from '../db.js';

export const DEFAULT_APPEARANCE = {
  name: 'Wren Assistant',
  greeting: 'Hi! Ask me anything about our services, prices or opening hours.',
  color: '#000000',
  position: 'right',
  suggestions: ['What are your prices?', 'Where are you located?', ''],
  branding: true,
  privacyUrl: '',
};

// Same rules as the Appearance page, enforced again here because the browser can be bypassed.
export const appearanceSchema = z.object({
  name: z.string().trim().min(2, 'Bot name must be 2 to 30 characters.').max(30, 'Bot name must be 2 to 30 characters.'),
  greeting: z.string().trim().min(5, 'Write a short greeting.').max(160, 'Keep the greeting under 160 characters.'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a color like #4f46e5.'),
  position: z.enum(['left', 'right'], 'Position must be left or right.'),
  suggestions: z.array(z.string().trim().max(60, 'Keep each suggestion under 60 characters.')).max(3, 'Use at most 3 suggestions.'),
  branding: z.boolean('Branding must be true or false.'),
  // Optional link to the business's own privacy policy. https only, so "javascript:" links are impossible.
  privacyUrl: z.string().trim().max(300, 'That link is too long.')
    .refine((v) => v === '' || /^https:\/\/[^\s]+$/.test(v), 'Enter a full https:// link, or leave it empty.')
    .default(''),
});

export function getBotByUser(userId) {
  return db.prepare('SELECT id, public_key FROM bots WHERE user_id = ?').get(userId);
}

export function getSettings(botId) {
  db.prepare('INSERT OR IGNORE INTO bot_settings (bot_id) VALUES (?)').run(botId);
  const row = db.prepare('SELECT appearance, allowed_domains FROM bot_settings WHERE bot_id = ?').get(botId);
  return {
    appearance: { ...DEFAULT_APPEARANCE, ...JSON.parse(row.appearance) },
    allowedDomains: JSON.parse(row.allowed_domains),
  };
}

export function saveAppearance(botId, appearance) {
  getSettings(botId); // make sure the row exists
  db.prepare('UPDATE bot_settings SET appearance = ? WHERE bot_id = ?').run(JSON.stringify(appearance), botId);
}

export function saveDomains(botId, domains) {
  getSettings(botId);
  db.prepare('UPDATE bot_settings SET allowed_domains = ? WHERE bot_id = ?').run(JSON.stringify(domains), botId);
}

/* ---------- allowed domains ---------- */

// Accepts "https://www.Example.com/page", "example.com" or "*.example.com".
export function normalizeDomain(input) {
  return String(input).trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
}
const DOMAIN_RE = /^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$|^localhost$/;
export const isValidDomain = (d) => DOMAIN_RE.test(d);

function hostMatches(host, rule) {
  if (rule.startsWith('*.')) return host.endsWith(rule.slice(1));     // any subdomain
  return host === rule || host === 'www.' + rule || 'www.' + host === rule;
}

// An empty list means "allow any website" so a new user can test straight away.
// Once the user adds at least one domain, everything else is refused.
export function originAllowed(origin, domains) {
  if (domains.length === 0) return true;
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return domains.some((rule) => hostMatches(host, rule));
  } catch {
    return false;   // "null" origins (local files) and malformed values
  }
}
