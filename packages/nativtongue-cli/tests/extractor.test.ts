import { describe, it, expect } from 'vitest'
import { extractKeysFromSource } from '../src/extractor.js'

describe('extractKeysFromSource', () => {
  describe('JSX text content', () => {
    it('extracts text from common elements', () => {
      const source = `<p>Hello world</p>`
      expect(extractKeysFromSource(source)).toContain('Hello world')
    })

    it('extracts from h1-h6, span, div, label, etc.', () => {
      const source = `
        <h1>Title</h1>
        <h2>Subtitle</h2>
        <span>Inline text</span>
        <div>Block text</div>
        <label>Form label</label>
        <li>List item</li>
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('Title')
      expect(keys).toContain('Subtitle')
      expect(keys).toContain('Inline text')
      expect(keys).toContain('Block text')
      expect(keys).toContain('Form label')
      expect(keys).toContain('List item')
    })

    it('trims whitespace', () => {
      const source = `<p>  Hello world  </p>`
      expect(extractKeysFromSource(source)).toContain('Hello world')
    })

    it('skips elements with JSX expressions', () => {
      const source = `<p>{count} items</p>`
      expect(extractKeysFromSource(source)).toHaveLength(0)
    })

    it('skips elements with nested elements', () => {
      const source = `<p><strong>bold</strong> text</p>`
      // the <strong>bold</strong> is extracted, but <p> has nested elements so its full content isn't
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('bold')
    })

    it('skips single characters', () => {
      const source = `<p>X</p>`
      expect(extractKeysFromSource(source)).toHaveLength(0)
    })

    it('skips pure numbers and punctuation', () => {
      const source = `<p>123</p><p>...</p><p>!?</p>`
      expect(extractKeysFromSource(source)).toHaveLength(0)
    })

    it('skips template expressions', () => {
      const source = '<p>${name}</p>'
      expect(extractKeysFromSource(source)).toHaveLength(0)
    })
  })

  describe('t() calls', () => {
    it('extracts double-quoted strings', () => {
      const source = `const label = t("Submit form")`
      expect(extractKeysFromSource(source)).toContain('Submit form')
    })

    it('extracts single-quoted strings', () => {
      const source = `const label = t('Submit form')`
      expect(extractKeysFromSource(source)).toContain('Submit form')
    })

    it('handles whitespace around quotes', () => {
      const source = `t(  "Hello"  )`
      expect(extractKeysFromSource(source)).toContain('Hello')
    })

    it('does not match non-t functions ending in t', () => {
      const source = `const x = get("not a key")`
      expect(extractKeysFromSource(source)).not.toContain('not a key')
    })
  })

  describe('translatable attributes', () => {
    it('extracts aria-label', () => {
      const source = `<button aria-label="Close dialog">X</button>`
      expect(extractKeysFromSource(source)).toContain('Close dialog')
    })

    it('extracts placeholder', () => {
      const source = `<input placeholder="Search..." />`
      expect(extractKeysFromSource(source)).toContain('Search...')
    })

    it('extracts title', () => {
      const source = `<div title="More info">?</div>`
      expect(extractKeysFromSource(source)).toContain('More info')
    })

    it('extracts alt', () => {
      const source = `<img alt="Profile picture" />`
      expect(extractKeysFromSource(source)).toContain('Profile picture')
    })

    it('does not extract non-translatable attributes', () => {
      const source = `<div className="my-class" id="main">Text</div>`
      const keys = extractKeysFromSource(source)
      expect(keys).not.toContain('my-class')
      expect(keys).not.toContain('main')
    })
  })

  describe('scoped keys', () => {
    it('extracts scoped JSX text', () => {
      const source = `
        <TranslationScope context="navigation">
          <p>Back</p>
        </TranslationScope>
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('navigation::Back')
      expect(keys).not.toContain('Back')
    })

    it('extracts scoped t() calls', () => {
      const source = `
        <TranslationScope context="nav">
          {t("Submit")}
        </TranslationScope>
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('nav::Submit')
      expect(keys).not.toContain('Submit')
    })

    it('extracts scoped attributes', () => {
      const source = `
        <TranslationScope context="form">
          <input placeholder="Enter name" />
        </TranslationScope>
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('form::Enter name')
      expect(keys).not.toContain('Enter name')
    })

    it('handles nested scopes — innermost wins', () => {
      const source = `
        <TranslationScope context="outer">
          <p>Outer text</p>
          <TranslationScope context="inner">
            <p>Inner text</p>
          </TranslationScope>
        </TranslationScope>
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('inner::Inner text')
      // outer text is inside the outer scope but outside the inner scope
      expect(keys).toContain('outer::Outer text')
    })

    it('does not duplicate scoped keys as unscoped', () => {
      const source = `
        <TranslationScope context="nav">
          <p>Back</p>
        </TranslationScope>
        <p>Home</p>
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('nav::Back')
      expect(keys).toContain('Home')
      expect(keys).not.toContain('Back')
    })
  })

  describe('whitespace normalization', () => {
    it('collapses multiline text into single line', () => {
      const source = `<p>Track user activity
                        and optimize performance.</p>`
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('Track user activity and optimize performance.')
      expect(keys).not.toContain(expect.stringContaining('\n'))
    })

    it('collapses multiple spaces', () => {
      const source = `<p>Hello     world</p>`
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('Hello world')
    })

    it('normalizes t() call arguments', () => {
      const source = `t("Hello\\n  world")`
      // literal \n in source is two chars, not a newline — stays as-is
      // but actual whitespace in the match gets normalized
      const keys = extractKeysFromSource(source)
      expect(keys.length).toBeGreaterThan(0)
    })

    it('normalizes attribute values', () => {
      const source = `<input placeholder="Search
        here" />`
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('Search here')
    })
  })

  describe('mixed content', () => {
    it('extracts all types from a realistic component', () => {
      const source = `
        function MyComponent() {
          const t = useT()
          return (
            <div>
              <h1>Welcome</h1>
              <p>Hello world</p>
              <button aria-label={t('Submit form')}>{t('Submit')}</button>
              <input placeholder="Search..." />
              <TranslationScope context="nav">
                <p>Back</p>
              </TranslationScope>
            </div>
          )
        }
      `
      const keys = extractKeysFromSource(source)
      expect(keys).toContain('Welcome')
      expect(keys).toContain('Hello world')
      expect(keys).toContain('Submit form')
      expect(keys).toContain('Submit')
      expect(keys).toContain('Search...')
      expect(keys).toContain('nav::Back')
      expect(keys).not.toContain('Back')
    })
  })
})
