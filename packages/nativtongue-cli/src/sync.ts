import fs from 'node:fs'
import { glob } from 'glob'
import { extractKeysFromFile } from './extractor.js'
import { syncLocaleFile } from './sync-locale.js'
import type { TranslateProvider } from './translate-provider.js'

export interface SyncOptions {
  srcDir: string
  i18nDir: string
  locales: string[]
  provider?: TranslateProvider
  prune?: boolean
}

export async function sync(options: SyncOptions) {
  const { srcDir, i18nDir, locales, provider, prune = false } = options

  const files = await glob('**/*.{tsx,jsx,ts,js}', {
    cwd: srcDir,
    absolute: true,
    ignore: ['**/node_modules/**', '**/dist/**'],
  })

  const staticKeys = new Set<string>()
  for (const file of files) {
    const keys = extractKeysFromFile(file)
    keys.forEach(k => staticKeys.add(k))
  }

  console.log(`[nativtongue] Found ${staticKeys.size} keys from static analysis`)

  const allKeys = Array.from(staticKeys).sort()
  fs.mkdirSync(i18nDir, { recursive: true })

  await Promise.allSettled(
    locales.map(locale =>
      syncLocaleFile({ locale, i18nDir, allKeys, provider, prune })
    )
  )
}
