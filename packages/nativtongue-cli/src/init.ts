import fs from 'node:fs'
import path from 'node:path'
import { sync } from './sync.js'
import { createClaudeCliProvider } from './translate-provider.js'

const VITE_CONFIG_NAMES = [
  'vite.config.ts',
  'vite.config.js',
  'vite.config.mts',
  'vite.config.mjs',
]

export async function init(locales: string[]) {
  const cwd = process.cwd()

  if (locales.length === 0) {
    console.error('[nativtongue] Specify at least one locale: nativtongue init fr es de')
    process.exit(1)
  }

  // 1. create .nativtonguerc.json
  const rcPath = path.join(cwd, '.nativtonguerc.json')
  if (fs.existsSync(rcPath)) {
    console.log('[nativtongue] .nativtonguerc.json already exists, skipping')
  } else {
    const rc = { srcDir: './src', i18nDir: './public/i18n', locales }
    fs.writeFileSync(rcPath, JSON.stringify(rc, null, 2) + '\n')
    console.log('[nativtongue] Created .nativtonguerc.json')
  }

  // 2. create i18n directory
  const i18nDir = path.join(cwd, 'public/i18n')
  fs.mkdirSync(i18nDir, { recursive: true })

  // 3. patch vite config
  const viteConfig = VITE_CONFIG_NAMES
    .map(name => path.join(cwd, name))
    .find(p => fs.existsSync(p))

  if (viteConfig) {
    let source = fs.readFileSync(viteConfig, 'utf-8')

    if (source.includes('tongueSync')) {
      console.log('[nativtongue] Vite config already has tongueSync plugin, skipping')
    } else {
      const importLine = "import { tongueSync } from 'nativtongue-cli/sync'\n"
      const lastImportIdx = source.lastIndexOf('\nimport ')
      if (lastImportIdx !== -1) {
        const lineEnd = source.indexOf('\n', lastImportIdx + 1)
        source = source.slice(0, lineEnd + 1) + importLine + source.slice(lineEnd + 1)
      } else {
        source = importLine + source
      }

      const pluginsMatch = source.match(/plugins\s*:\s*\[/)
      if (pluginsMatch && pluginsMatch.index !== undefined) {
        const insertAt = pluginsMatch.index + pluginsMatch[0].length
        source = source.slice(0, insertAt) + '\n    tongueSync(),' + source.slice(insertAt)
      } else {
        console.warn('[nativtongue] Could not find plugins array in vite config — add tongueSync() manually')
      }

      fs.writeFileSync(viteConfig, source)
      console.log(`[nativtongue] Patched ${path.basename(viteConfig)}`)
    }
  } else {
    console.warn('[nativtongue] No vite.config found — add tongueSync() plugin manually')
  }

  // 4. add .nativtongue to .gitignore
  const gitignorePath = path.join(cwd, '.gitignore')
  if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, 'utf-8')
    if (!gitignore.includes('.nativtongue')) {
      fs.appendFileSync(gitignorePath, '\n# nativtongue\n.nativtongue/\n')
      console.log('[nativtongue] Added .nativtongue/ to .gitignore')
    }
  } else {
    fs.writeFileSync(gitignorePath, '# nativtongue\n.nativtongue/\n')
    console.log('[nativtongue] Created .gitignore')
  }

  // 5. extract keys and translate
  const srcDir = path.resolve(cwd, './src')
  console.log('\n[nativtongue] Extracting and translating...')
  await sync({
    srcDir,
    i18nDir,
    locales,
    provider: createClaudeCliProvider(),
  })

  console.log(`
Done! Wrap your root component:

  import { TranslationProvider } from 'nativtongue'

  <TranslationProvider defaultLocale="en">
    <App />
  </TranslationProvider>

Start your dev server — translations sync automatically on save.
`)
}
