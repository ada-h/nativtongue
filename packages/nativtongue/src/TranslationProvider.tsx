import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react'
import type {
  TranslationProviderProps,
  TranslationContextValue,
  TranslationMap,
} from './types'
import { translate } from './translate'

const TranslationContext = createContext<TranslationContextValue | null>(null)

const originalTextMap = new WeakMap<Text, string>()
const originalAttrMap = new WeakMap<Element, Record<string, string>>()

const TRANSLATABLE_ATTRS = ['aria-label', 'placeholder', 'title', 'alt']

function findScope(node: Node): string | null {
  let el = node.parentElement
  while (el) {
    const scope = el.getAttribute('data-nativtongue-scope')
    if (scope) return scope
    el = el.parentElement
  }
  return null
}

const translationValues = new Set<string>()

function rebuildTranslationValues(translations: TranslationMap) {
  translationValues.clear()
  for (const v of Object.values(translations)) {
    if (v) translationValues.add(v)
  }
}

function translateNode(node: Text, translations: TranslationMap) {
  const text = node.textContent?.trim()
  if (!text) return

  if (!originalTextMap.has(node)) {
    // if the text is already a translation value, this is React-managed
    // translated content (e.g. from useT) — don't re-translate it
    if (translationValues.has(text)) return
    originalTextMap.set(node, text)
  }

  const original = originalTextMap.get(node)!
  const scope = findScope(node)
  const translated = translate(original, translations, scope)
  if (node.textContent !== translated) {
    node.textContent = translated
  }
}

function translateAttrs(el: Element, translations: TranslationMap) {
  if (!originalAttrMap.has(el)) {
    const originals: Record<string, string> = {}
    for (const attr of TRANSLATABLE_ATTRS) {
      const val = el.getAttribute(attr)
      if (val?.trim()) originals[attr] = val.trim()
    }
    if (Object.keys(originals).length > 0) originalAttrMap.set(el, originals)
  }

  const originals = originalAttrMap.get(el)
  if (!originals) return

  const scope = findScope(el)
  for (const [attr, original] of Object.entries(originals)) {
    const translated = translate(original, translations, scope)
    if (el.getAttribute(attr) !== translated) {
      el.setAttribute(attr, translated)
    }
  }
}

function walkAndTranslate(root: HTMLElement, translations: TranslationMap) {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const text = node.textContent?.trim()
        if (!text) return NodeFilter.FILTER_REJECT
        const parent = node.parentElement?.tagName.toLowerCase()
        if (parent === 'script' || parent === 'style') {
          return NodeFilter.FILTER_REJECT
        }
        return NodeFilter.FILTER_ACCEPT
      }
    }
  )

  const nodes: Text[] = []
  let node: Text | null
  while ((node = walker.nextNode() as Text | null)) {
    nodes.push(node)
  }

  nodes.forEach(n => translateNode(n, translations))

  // translate attributes on elements
  const elWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
  let el: Element | null
  while ((el = elWalker.nextNode() as Element | null)) {
    translateAttrs(el, translations)
  }
}

const defaultFetch = (locale: string) => fetch(`/i18n/${locale}.json`)

export function TranslationProvider({
  defaultLocale = 'en',
  locale: controlledLocale,
  sourceLocale = 'en',
  fetch: fetchTranslations = defaultFetch,
  children,
  fallback = null,
  onMissing,
}: TranslationProviderProps) {
  const [internalLocale, setInternalLocale] = useState(controlledLocale ?? defaultLocale)
  const locale = controlledLocale ?? internalLocale
  const [translations, setTranslations] = useState<TranslationMap>({})
  const [loading, setLoading] = useState(locale !== sourceLocale)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<MutationObserver | null>(null)
  const onMissingRef = useRef(onMissing)
  onMissingRef.current = onMissing
  const fetchRef = useRef(fetchTranslations)
  fetchRef.current = fetchTranslations
  const reportedMissing = useRef(new Set<string>())
  const loadIdRef = useRef(0)
  const hasLoadedOnce = useRef(false)

  const applyTranslations = useCallback(
    (root: HTMLElement, map: TranslationMap) => {
      walkAndTranslate(root, map)
    },
    []
  )

  const loadTranslations = useCallback(
    async (targetLocale: string) => {
      if (targetLocale === sourceLocale) {
        setTranslations({})
        setLoading(false)
        hasLoadedOnce.current = true
        return
      }

      // only show fallback on initial load, not on locale switches
      if (!hasLoadedOnce.current) setLoading(true)
      const id = ++loadIdRef.current
      try {
        const response = await fetchRef.current(targetLocale)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        if (id !== loadIdRef.current) return
        const data: TranslationMap = await response.json()
        delete data._disclaimer
        setTranslations(data)
      } catch (error) {
        if (id !== loadIdRef.current) return
        console.error(
          `[nativtongue] Failed to load translations for "${targetLocale}":`,
          error
        )
        setTranslations({})
      } finally {
        if (id === loadIdRef.current) {
          setLoading(false)
          hasLoadedOnce.current = true
        }
      }
    },
    [sourceLocale]
  )

  const setLocale = useCallback((newLocale: string) => {
    setInternalLocale(newLocale)
  }, [])

  useEffect(() => {
    loadTranslations(locale)
  }, [locale, loadTranslations])

  // once translations are loaded, walk the DOM and translate
  // then watch for any new nodes that appear later
  useEffect(() => {
    const container = containerRef.current
    if (!container || loading) return

    rebuildTranslationValues(translations)
    applyTranslations(container, translations)

    // report missing keys (deduped per locale)
    if (onMissingRef.current && Object.keys(translations).length > 0) {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
      let n: Text | null
      while ((n = walker.nextNode() as Text | null)) {
        const original = originalTextMap.get(n)
        if (!original || original in translations) continue
        const reportKey = `${locale}:${original}`
        if (reportedMissing.current.has(reportKey)) continue
        reportedMissing.current.add(reportKey)
        onMissingRef.current(original, locale)
      }
    }

    // watch for new nodes added later (dynamic content)
    observerRef.current = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.TEXT_NODE) {
            translateNode(node as Text, translations)
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            walkAndTranslate(node as HTMLElement, translations)
          }
        })

        if (
          mutation.type === 'characterData' &&
          mutation.target.nodeType === Node.TEXT_NODE
        ) {
          translateNode(mutation.target as Text, translations)
        }

        if (
          mutation.type === 'attributes' &&
          mutation.target.nodeType === Node.ELEMENT_NODE
        ) {
          translateAttrs(mutation.target as Element, translations)
        }
      })
    })

    observerRef.current.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATABLE_ATTRS,
    })

    return () => {
      observerRef.current?.disconnect()
    }
  }, [translations, loading, locale, applyTranslations])

  if (loading) return <>{fallback}</>

  return (
    <TranslationContext.Provider
      value={{ locale, translations, setLocale }}
    >
      <div ref={containerRef} style={{ display: 'contents' }}>
        {children}
      </div>
    </TranslationContext.Provider>
  )
}

export function useTranslation() {
  const context = useContext(TranslationContext)
  if (!context) {
    throw new Error(
      '[nativtongue] useTranslation must be used inside a TranslationProvider'
    )
  }
  return context
}
