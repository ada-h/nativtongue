# nativtongue

Zero boilerplate i18n for React. Just write your UI — translations happen automatically.

```bash
npm install nativtongue
npm install -D nativtongue-cli
npx nativtongue init fr es de
```

```tsx
<TranslationProvider defaultLocale="en">
  <h1>Welcome to my app</h1>
  <p>This text is translated automatically.</p>
  <button aria-label="Submit form">Submit</button>
</TranslationProvider>
```

No wrappers. No function calls. No translation files to manage. Start your dev server and translations sync as you code.

Switch languages from anywhere in your app:

```tsx
import { useTranslation } from 'nativtongue'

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
```

## How it works

1. Wrap your app with `TranslationProvider`
2. The DOM walker translates all text and attributes (`aria-label`, `placeholder`, `title`, `alt`)
3. `useTranslation()` gives you `locale` and `setLocale` to switch languages
4. The Vite plugin extracts keys from your source files and auto-translates via Claude
5. Translation files are generated and updated automatically

## Packages

| Package | Description |
|---------|-------------|
| [nativtongue](packages/nativtongue) | React runtime — TranslationProvider, scopes, hooks |
| [nativtongue-cli](packages/nativtongue-cli) | Dev tooling — CLI, Vite plugin, static extractor, Claude translation |

## License

MIT
