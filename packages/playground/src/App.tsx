import { useState } from 'react'
import { TranslationProvider, TranslationScope, useTranslation } from 'nativtongue'

function LanguagePicker() {
  const { locale, setLocale } = useTranslation()
  return (
    <select value={locale} onChange={e => setLocale(e.target.value)}>
      <option value="en">English</option>
      <option value="fr">French</option>
      <option value="es">Spanish</option>
    </select>
  )
}

function AutomaticTranslation() {
  return (
    <section>
      <h2>Automatic translation</h2>
      <p>Plain JSX text is translated automatically via the DOM walker.</p>
      <p>No wrappers, no function calls, just write text.</p>
    </section>
  )
}

function ScopedTranslation() {
  return (
    <section>
      <h2>Scoped translation</h2>
      <p>The same word can translate differently depending on context.</p>
      <TranslationScope context="navigation">
        <p>Back</p>
      </TranslationScope>
      <TranslationScope context="body">
        <p>Back</p>
      </TranslationScope>
      <p>Back</p>
    </section>
  )
}

function AttributeTranslation() {
  return (
    <section>
      <h2>Attribute translation</h2>
      <p>Attributes like aria-label, placeholder, title, and alt are translated automatically.</p>
      <button aria-label="Submit form">Submit</button>
      <input placeholder="Search..." />
    </section>
  )
}

function DynamicContent() {
  const [message, setMessage] = useState<string | null>(null)

  return (
    <section>
      <h2>Dynamic content</h2>
      <p>Content added after initial render is picked up by the MutationObserver.</p>
      <button onClick={() => setMessage('This text was added dynamically')}>
        Load dynamic content
      </button>
      {message && <p>{message}</p>}
    </section>
  )
}

export default function App() {
  return (
    <TranslationProvider defaultLocale="en" fallback={<p>Loading...</p>}>
      <header>
        <h1>nativtongue playground</h1>
        <h2> new text</h2>
        <div> Text in div</div>
        <LanguagePicker />
      </header>

      <main>
        <AutomaticTranslation />
        <ScopedTranslation />
        <AttributeTranslation />
        <DynamicContent />
      </main>
    </TranslationProvider>
  )
}
