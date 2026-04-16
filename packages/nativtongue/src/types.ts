import type { ReactNode } from 'react'

export interface TranslationProviderProps {
  defaultLocale?: string
  locale?: string
  sourceLocale?: string
  fetch?: (locale: string) => Promise<Response>
  children: ReactNode
  fallback?: ReactNode
  onMissing?: (key: string, locale: string) => void
}

export interface TranslationScopeProps {
  context: string
  children: ReactNode
}

export type TranslationMap = Record<string, string>

export interface TranslationContextValue {
  locale: string
  translations: TranslationMap
  setLocale: (locale: string) => void
}