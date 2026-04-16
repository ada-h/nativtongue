import { useState } from 'react'
import { TranslationProvider, TranslationScope, useTranslation } from 'nativtongue'
import './App.css'

function LanguagePicker() {
  const { locale, setLocale } = useTranslation()
  const languages = [
    { code: 'en', flag: '🇬🇧', name: 'English' },
    { code: 'fr', flag: '🇫🇷', name: 'French' },
    { code: 'es', flag: '🇪🇸', name: 'Spanish' },
  ]

  return (
    <div className="language-picker">
      {languages.map(lang => (
        <button
          key={lang.code}
          className={`lang-btn ${locale === lang.code ? 'active' : ''}`}
          onClick={() => setLocale(lang.code)}
          title={lang.name}
        >
          <span className="flag">{lang.flag}</span>
          <span className="lang-name">{lang.name}</span>
        </button>
      ))}
    </div>
  )
}

function Hero() {
  return (
    <section className="hero">
      <h1>Welcome to nativtongue</h1>
      <p>Zero boilerplate i18n for React. Just write your UI — translations happen automatically.</p>
    </section>
  )
}

function FeatureCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      {children}
    </div>
  )
}

function AutomaticDemo() {
  return (
    <section className="demo-section">
      <h2>Automatic translation</h2>
      <p className="section-desc">Plain JSX text is translated automatically. No wrappers, no function calls.</p>
      <div className="card-grid">
        <FeatureCard title="Getting started">
          <p>Install the package and wrap your app. That's it.</p>
        </FeatureCard>
        <FeatureCard title="How it works">
          <p>A DOM walker finds every text node and translates it using your locale files.</p>
        </FeatureCard>
        <FeatureCard title="Dynamic content">
          <p>New content added after render is picked up automatically by a MutationObserver.</p>
        </FeatureCard>
      </div>
    </section>
  )
}

function ScopedDemo() {
  return (
    <section className="demo-section">
      <h2>Context-aware translation</h2>
      <p className="section-desc">The same word translates differently depending on context.</p>
      <div className="scope-demo">
        <div className="scope-item">
          <span className="scope-label">navigation</span>
          <TranslationScope context="navigation">
            <span className="scope-value">Back</span>
          </TranslationScope>
        </div>
        <div className="scope-item">
          <span className="scope-label">body</span>
          <TranslationScope context="body">
            <span className="scope-value">Back</span>
          </TranslationScope>
        </div>
        <div className="scope-item">
          <span className="scope-label">default</span>
          <span className="scope-value">Back</span>
        </div>
      </div>
    </section>
  )
}

function AttributeDemo() {
  return (
    <section className="demo-section">
      <h2>Attribute translation</h2>
      <p className="section-desc">Attributes like placeholder, aria-label, and title are translated too.</p>
      <div className="attribute-demo">
        <input className="demo-input" placeholder="Search for anything..." />
        <button className="demo-btn" aria-label="Submit your search" title="Click to submit">Submit</button>
      </div>
    </section>
  )
}

function DynamicDemo() {
  const [messages, setMessages] = useState<string[]>([])

  const addMessage = () => {
    const texts = [
      'This message was added dynamically',
      'The MutationObserver caught this one',
      'Translation happens instantly',
    ]
    setMessages(prev => [...prev, texts[prev.length % texts.length]])
  }

  return (
    <section className="demo-section">
      <h2>Dynamic content</h2>
      <p className="section-desc">Content added after initial render is translated on the fly.</p>
      <button className="demo-btn" onClick={addMessage}>Add dynamic content</button>
      <div className="dynamic-messages">
        {messages.map((msg, i) => (
          <div key={i} className="message-bubble">
            <p>{msg}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function App() {
  return (
    <TranslationProvider defaultLocale="en" fallback={<div className="loading">Loading translations...</div>}>
      <div className="app">
        <nav className="topbar">
          <div className="logo">nativtongue</div>
          <LanguagePicker />
        </nav>

        <Hero />

        <main className="content">
          <AutomaticDemo />
          <ScopedDemo />
          <AttributeDemo />
          <DynamicDemo />
        </main>

        <footer>
          <p>Built with nativtongue. Translations powered by Claude.</p>
        </footer>
      </div>
    </TranslationProvider>
  )
}
