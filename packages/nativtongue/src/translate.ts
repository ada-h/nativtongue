import { useCallback } from 'react'
import type { TranslationMap } from './types'
import { useTranslation } from './TranslationProvider'
import { useScope } from './TranslationScope'

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

export function translate(
  text: string,
  translations: TranslationMap,
  scope: string | null
): string {
  if (!text.trim()) return text

  const normalized = normalizeWhitespace(text)

  // try scoped key first e.g. "navigation::Back"
  if (scope) {
    const scopedKey = `${scope}::${normalized}`
    if (translations[scopedKey]) {
      return translations[scopedKey]
    }
  }

  // fall back to plain key — empty string means untranslated, show original
  return translations[normalized] || text
}

export function useT() {
  const { translations } = useTranslation()
  const scope = useScope()

  return useCallback(
    (text: string) => translate(text, translations, scope),
    [translations, scope]
  )
}
