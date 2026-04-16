import { useCallback } from 'react'
import type { TranslationMap } from './types'
import { useTranslation } from './TranslationProvider'
import { useScope } from './TranslationScope'

export function translate(
  text: string,
  translations: TranslationMap,
  scope: string | null
): string {
  if (!text.trim()) return text

  // try scoped key first e.g. "navigation::Back"
  if (scope) {
    const scopedKey = `${scope}::${text}`
    if (translations[scopedKey]) {
      return translations[scopedKey]
    }
  }

  // fall back to plain key — empty string means untranslated, show original
  return translations[text] || text
}

export function useT() {
  const { translations } = useTranslation()
  const scope = useScope()

  return useCallback(
    (text: string) => translate(text, translations, scope),
    [translations, scope]
  )
}
