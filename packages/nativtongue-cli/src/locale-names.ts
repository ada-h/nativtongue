export const LOCALE_NAMES: Record<string, string> = {
  fr: 'French', es: 'Spanish', de: 'German', it: 'Italian', pt: 'Portuguese',
  ja: 'Japanese', ko: 'Korean', zh: 'Chinese', ar: 'Arabic', ru: 'Russian',
  nl: 'Dutch', sv: 'Swedish', da: 'Danish', no: 'Norwegian', fi: 'Finnish',
  pl: 'Polish', cs: 'Czech', tr: 'Turkish', th: 'Thai', vi: 'Vietnamese',
  hi: 'Hindi', he: 'Hebrew', uk: 'Ukrainian', ro: 'Romanian', hu: 'Hungarian',
}

export const LOCALE_RE = /^[a-z]{2,3}(-[A-Z]{2,3})?$/

export function localeName(code: string): string {
  return LOCALE_NAMES[code] ?? code
}

export function isValidLocale(locale: string): boolean {
  return LOCALE_RE.test(locale)
}

export function parseJsonResponse(raw: string): Record<string, string> {
  let cleaned = raw.trim()
  if (cleaned.startsWith('```'))
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '')
  return JSON.parse(cleaned)
}
