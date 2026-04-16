import fs from 'node:fs'

/**
 * Extracts translation keys from source files using regex-based parsing.
 * Finds strings in:
 * - t("string literal") / t('string literal') calls
 * - JSX text children (plain text inside elements)
 * Scoped regions are extracted as scoped keys only (not duplicated as unscoped).
 */

// t("...") or t('...')
const T_FUNCTION_RE = /\bt\(\s*["']([^"']+)["']\s*\)/g

// plain text inside common JSX elements (supports multiline)
const JSX_TEXT_RE =
  /<(h[1-6]|p|span|div|li|td|th|label|a|strong|em)(?:\s[^>]*)?>([^<{]+?)<\/\1>/gs

// button text — match text between the last > and </button>, excluding JS artifacts
const BUTTON_TEXT_RE = />([^<{}>)]+)<\/button>/gs

// translatable JSX attributes
const ATTR_RE = /(?:aria-label|placeholder|title|alt)=["']([^"']+)["']/g

// <TranslationScope context="scopeName">
const SCOPE_RE = /<TranslationScope\s+context=["']([^"']+)["']\s*>/g
const SCOPE_CLOSE_RE = /<\/TranslationScope>/g

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

function isTranslatableText(text: string): boolean {
  if (!text || text.length < 2) return false
  if (text.includes('${')) return false
  if (/^[\d\s.,!?;:'"()-]+$/.test(text)) return false
  return true
}

export function extractKeysFromSource(source: string): string[] {
  const keys = new Set<string>()

  // find scoped regions first so we can exclude them from the top-level pass
  const events: Array<{ pos: number; type: 'open' | 'close'; scope?: string }> = []

  for (const match of source.matchAll(SCOPE_RE)) {
    events.push({ pos: match.index!, type: 'open', scope: match[1] })
  }
  for (const match of source.matchAll(SCOPE_CLOSE_RE)) {
    events.push({ pos: match.index!, type: 'close' })
  }

  events.sort((a, b) => a.pos - b.pos)

  const scopeStack: Array<{ pos: number; scope: string }> = []
  const regions: Array<{ scope: string; start: number; end: number }> = []

  for (const event of events) {
    if (event.type === 'open') {
      scopeStack.push({ pos: event.pos, scope: event.scope! })
    } else if (scopeStack.length > 0) {
      const open = scopeStack.pop()!
      regions.push({ scope: open.scope, start: open.pos, end: event.pos })
    }
  }

  function isInScope(pos: number): boolean {
    return regions.some(r => pos >= r.start && pos < r.end)
  }

  // top-level extraction — skip anything inside a scope region
  for (const match of source.matchAll(T_FUNCTION_RE)) {
    if (!isInScope(match.index!)) keys.add(normalizeWhitespace(match[1]))
  }

  for (const match of source.matchAll(JSX_TEXT_RE)) {
    if (!isInScope(match.index!)) {
      const text = normalizeWhitespace(match[2])
      if (isTranslatableText(text)) keys.add(text)
    }
  }

  for (const match of source.matchAll(BUTTON_TEXT_RE)) {
    if (!isInScope(match.index!)) {
      const text = normalizeWhitespace(match[1])
      if (isTranslatableText(text)) keys.add(text)
    }
  }

  for (const match of source.matchAll(ATTR_RE)) {
    if (!isInScope(match.index!)) {
      const text = normalizeWhitespace(match[1])
      if (isTranslatableText(text)) keys.add(text)
    }
  }

  // scoped extraction
  for (const { scope, start, end } of regions) {
    const region = source.slice(start, end)

    for (const match of region.matchAll(T_FUNCTION_RE)) {
      keys.add(`${scope}::${normalizeWhitespace(match[1])}`)
    }
    for (const match of region.matchAll(JSX_TEXT_RE)) {
      const text = normalizeWhitespace(match[2])
      if (isTranslatableText(text)) {
        keys.add(`${scope}::${text}`)
      }
    }
    for (const match of region.matchAll(BUTTON_TEXT_RE)) {
      const text = normalizeWhitespace(match[1])
      if (isTranslatableText(text)) {
        keys.add(`${scope}::${text}`)
      }
    }
    for (const match of region.matchAll(ATTR_RE)) {
      const text = normalizeWhitespace(match[1])
      if (isTranslatableText(text)) {
        keys.add(`${scope}::${text}`)
      }
    }
  }

  return Array.from(keys)
}

export function extractKeysFromFile(filePath: string): string[] {
  const source = fs.readFileSync(filePath, 'utf-8')
  return extractKeysFromSource(source)
}
