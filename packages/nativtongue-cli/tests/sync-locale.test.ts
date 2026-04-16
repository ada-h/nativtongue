import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { syncLocaleFile } from '../src/sync-locale.js'

let tmpDir: string

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nativtongue-test-'))
})

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true })
})

function readLocale(locale: string): Record<string, string> {
  const raw = JSON.parse(fs.readFileSync(path.join(tmpDir, `${locale}.json`), 'utf-8'))
  return raw
}

function writeLocale(locale: string, data: Record<string, string>) {
  fs.writeFileSync(path.join(tmpDir, `${locale}.json`), JSON.stringify(data, null, 2))
}

describe('syncLocaleFile', () => {
  describe('new locale file', () => {
    it('creates file with empty values when no provider', async () => {
      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello', 'World'],
      })

      const data = readLocale('fr')
      expect(data._disclaimer).toBeDefined()
      expect(data.Hello).toBe('')
      expect(data.World).toBe('')
    })

    it('creates file with translations when provider is given', async () => {
      const provider = {
        async translate(keys: string[]) {
          return Object.fromEntries(keys.map(k => [k, `translated:${k}`]))
        },
      }

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello', 'World'],
        provider,
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('translated:Hello')
      expect(data.World).toBe('translated:World')
    })
  })

  describe('existing translations', () => {
    it('preserves existing translations', async () => {
      writeLocale('fr', { Hello: 'Bonjour', World: 'Monde' })

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello', 'World', 'New key'],
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('Bonjour')
      expect(data.World).toBe('Monde')
      expect(data['New key']).toBe('')
    })

    it('preserves existing translations with disclaimer', async () => {
      writeLocale('fr', {
        _disclaimer: 'old disclaimer',
        Hello: 'Bonjour',
      })

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('Bonjour')
      // disclaimer should not appear as a stale key
    })
  })

  describe('stale keys', () => {
    it('keeps stale keys by default', async () => {
      writeLocale('fr', { Hello: 'Bonjour', OldKey: 'Ancienne clé' })

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('Bonjour')
      expect(data.OldKey).toBe('Ancienne clé')
    })

    it('removes stale keys with prune', async () => {
      writeLocale('fr', { Hello: 'Bonjour', OldKey: 'Ancienne clé' })

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
        prune: true,
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('Bonjour')
      expect(data.OldKey).toBeUndefined()
    })
  })

  describe('retranslateEmpty', () => {
    it('does not retranslate empty values by default', async () => {
      writeLocale('fr', { Hello: '' })

      const provider = {
        translate: async (keys: string[]) =>
          Object.fromEntries(keys.map(k => [k, `translated:${k}`])),
      }

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
        provider,
        retranslateEmpty: false,
      })

      const data = readLocale('fr')
      // key exists in existing, so it's not "missing" — empty value preserved
      expect(data.Hello).toBe('')
    })

    it('retranslates empty values when retranslateEmpty is true', async () => {
      writeLocale('fr', { Hello: '' })

      const provider = {
        translate: async (keys: string[]) =>
          Object.fromEntries(keys.map(k => [k, `translated:${k}`])),
      }

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
        provider,
        retranslateEmpty: true,
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('translated:Hello')
    })
  })

  describe('disclaimer', () => {
    it('adds disclaimer as first key', async () => {
      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
      })

      const raw = fs.readFileSync(path.join(tmpDir, 'fr.json'), 'utf-8')
      const firstKey = raw.match(/"([^"]+)"/)![1]
      expect(firstKey).toBe('_disclaimer')
    })

    it('does not treat disclaimer as stale key', async () => {
      writeLocale('fr', {
        _disclaimer: 'Translations generated by Claude. Review before shipping to production.',
        Hello: 'Bonjour',
      })

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
        prune: true,
      })

      const data = readLocale('fr')
      expect(data._disclaimer).toBeDefined()
      expect(data.Hello).toBe('Bonjour')
    })
  })

  describe('provider errors', () => {
    it('falls back to empty strings on translation failure', async () => {
      const provider = {
        translate: async () => {
          throw new Error('API down')
        },
      }

      await syncLocaleFile({
        locale: 'fr',
        i18nDir: tmpDir,
        allKeys: ['Hello'],
        provider,
      })

      const data = readLocale('fr')
      expect(data.Hello).toBe('')
    })
  })

  describe('abort signal', () => {
    it('re-throws AbortError without writing file', async () => {
      const controller = new AbortController()
      controller.abort()

      const provider = {
        translate: async () => {
          throw Object.assign(new Error('aborted'), { name: 'AbortError' })
        },
      }

      await expect(
        syncLocaleFile({
          locale: 'fr',
          i18nDir: tmpDir,
          allKeys: ['Hello'],
          provider,
          signal: controller.signal,
        })
      ).rejects.toThrow('aborted')

      expect(fs.existsSync(path.join(tmpDir, 'fr.json'))).toBe(false)
    })
  })
})
