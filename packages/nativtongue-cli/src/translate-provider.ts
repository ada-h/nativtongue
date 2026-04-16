import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { localeName, parseJsonResponse } from './locale-names.js'

const execFileAsync = promisify(execFile)

export interface TranslateProvider {
  translate(keys: string[], targetLocale: string, signal?: AbortSignal): Promise<Record<string, string>>
}

function buildPrompt(batch: string[], targetLocale: string): string {
  return `Translate the following UI strings to ${localeName(targetLocale)} (${targetLocale}). Return ONLY a JSON object mapping each original string to its translation. No markdown, no explanation, no wrapping.

Some keys use "scope::text" format (e.g. "navigation::Back"). The scope is context, not text to translate. Translate only the part after "::" but keep the full key in the output. For example, "navigation::Back" should be translated based on the word "Back" in a navigation context.

Strings to translate:
${JSON.stringify(batch, null, 2)}`
}

const BATCH_SIZE = 50

export function createClaudeCliProvider(): TranslateProvider {
  return {
    async translate(keys, targetLocale, signal) {
      const result: Record<string, string> = {}

      for (let i = 0; i < keys.length; i += BATCH_SIZE) {
        const batch = keys.slice(i, i + BATCH_SIZE)
        const prompt = buildPrompt(batch, targetLocale)

        try {
          const { stdout } = await execFileAsync('claude', ['-p', prompt], {
            maxBuffer: 10 * 1024 * 1024,
            signal,
          })

          const parsed = parseJsonResponse(stdout)
          Object.assign(result, parsed)
        } catch (err: any) {
          if (err?.name === 'AbortError') throw err
          console.warn(`[nativtongue] Claude CLI failed for batch ${i / BATCH_SIZE + 1}:`, err)
          for (const k of batch) result[k] = ''
        }
      }

      return result
    },
  }
}

