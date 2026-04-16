import fs from 'node:fs'
import path from 'node:path'
import { glob } from 'glob'
import type { Plugin } from 'vite'
import { extractKeysFromSource } from './extractor.js'
import { isValidLocale } from './locale-names.js'
import { createClaudeCliProvider } from './translate-provider.js'
import { syncLocaleFile } from './sync-locale.js'

export interface TongueSyncOptions {
  srcDir?: string
  i18nDir?: string
  locales?: string[]
}

export function tongueSync(options?: TongueSyncOptions): Plugin {
  const keyCache = new Map<string, string[]>()
  let lastSyncedSnapshot = ''
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let inFlightAbort: AbortController | null = null
  let syncing = false

  let srcDir: string
  let i18nDir: string
  let locales: string[]

  const provider = createClaudeCliProvider()

  function loadRcConfig() {
    const rcPath = path.resolve(process.cwd(), '.nativtonguerc.json')
    if (fs.existsSync(rcPath)) {
      try {
        return JSON.parse(fs.readFileSync(rcPath, 'utf-8'))
      } catch { /* ignore */ }
    }
    return {}
  }

  function getAllKeys(): string[] {
    const all = new Set<string>()
    for (const keys of keyCache.values()) keys.forEach(k => all.add(k))
    return Array.from(all).sort()
  }

  function updateFileCache(filePath: string) {
    try {
      const source = fs.readFileSync(filePath, 'utf-8')
      keyCache.set(filePath, extractKeysFromSource(source))
    } catch {
      keyCache.delete(filePath)
    }
  }

  async function initialScan() {
    const files = await glob('**/*.{tsx,jsx,ts,js}', {
      cwd: srcDir,
      absolute: true,
      ignore: ['**/node_modules/**', '**/dist/**'],
    })
    for (const file of files) updateFileCache(file)
  }

  function scheduleSync() {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => runSync(), 5000)
  }

  async function runSync() {
    if (locales.length === 0) return

    const allKeys = getAllKeys()
    const snapshot = JSON.stringify(allKeys)
    if (snapshot === lastSyncedSnapshot) return
    lastSyncedSnapshot = snapshot

    if (inFlightAbort) {
      inFlightAbort.abort()
      inFlightAbort = null
    }

    syncing = true
    const abort = new AbortController()
    inFlightAbort = abort

    try {
      fs.mkdirSync(i18nDir, { recursive: true })

      await Promise.allSettled(
        locales.map(locale =>
          syncLocaleFile({
            locale,
            i18nDir,
            allKeys,
            provider,
            prune: true,
            retranslateEmpty: true,
            signal: abort.signal,
          })
        )
      )
    } finally {
      syncing = false
      inFlightAbort = null
    }
  }

  return {
    name: 'nativtongue',

    configResolved() {
      const rc = loadRcConfig()
      srcDir = path.resolve(process.cwd(), options?.srcDir ?? rc.srcDir ?? './src')
      i18nDir = path.resolve(process.cwd(), options?.i18nDir ?? rc.i18nDir ?? './public/i18n')
      const rawLocales: string[] = options?.locales ?? rc.locales ?? []
      const invalid = rawLocales.filter(l => !isValidLocale(l))
      if (invalid.length > 0) {
        console.warn(`[nativtongue] Invalid locale codes ignored: ${invalid.join(', ')}`)
      }
      locales = rawLocales.filter(l => isValidLocale(l))
    },

    configureServer() {
      initialScan().then(() => {
        if (locales.length > 0) runSync()
      })
    },

    handleHotUpdate({ file }) {
      if (!file.startsWith(srcDir)) return
      if (!file.match(/\.(tsx?|jsx?)$/)) return
      if (file.startsWith(i18nDir)) return
      if (syncing) return

      updateFileCache(file)
      scheduleSync()
    },
  }
}
