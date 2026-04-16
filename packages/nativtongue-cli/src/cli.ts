#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { sync } from './sync.js'
import { init } from './init.js'
import { createClaudeCliProvider } from './translate-provider.js'
import { isValidLocale } from './locale-names.js'

interface Config {
  srcDir?: string
  i18nDir?: string
  locales?: string[]
}

function loadConfig(): Config {
  const configPath = path.resolve(process.cwd(), '.nativtonguerc.json')
  if (!fs.existsSync(configPath)) return {}

  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  } catch {
    console.error(`[nativtongue] Invalid JSON in ${configPath}`)
    process.exit(1)
  }
}

async function main() {
  const command = process.argv[2]

  if (!command || command === 'help' || command === '--help') {
    console.log(`
nativtongue — translation sync CLI

Commands:
  init <locales...>    Set up nativtongue in your project
                       Example: nativtongue init fr es de

  sync [options]       Extract keys and update translation files
    --translate        Auto-fill missing translations
    --prune            Remove stale keys from translation files

Translation uses your local Claude Code installation (no API key needed).
`)
    return
  }

  if (command === 'init') {
    const locales = process.argv.slice(3).filter(a => !a.startsWith('-'))
    init(locales)
    return
  }

  if (command === 'sync') {
    const config = loadConfig()
    const shouldTranslate = process.argv.includes('--translate')
    const shouldPrune = process.argv.includes('--prune')

    const srcDir = path.resolve(process.cwd(), config.srcDir ?? './src')
    const i18nDir = path.resolve(process.cwd(), config.i18nDir ?? './public/i18n')

    const rawLocales = config.locales ?? []
    const invalid = rawLocales.filter(l => !isValidLocale(l))
    if (invalid.length > 0) {
      console.error(`[nativtongue] Invalid locale codes: ${invalid.join(', ')}`)
      process.exit(1)
    }
    const locales = rawLocales

    if (locales.length === 0) {
      console.error('[nativtongue] No locales configured. Add "locales" to .nativtonguerc.json')
      process.exit(1)
    }

    let provider = undefined
    if (shouldTranslate) {
      provider = createClaudeCliProvider()
    }

    await sync({ srcDir, i18nDir, locales, provider, prune: shouldPrune })
  } else {
    console.error(`Unknown command: ${command}`)
    process.exit(1)
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
