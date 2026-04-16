import { createContext, useContext } from 'react'
import type { TranslationScopeProps } from './types'

const ScopeContext = createContext<string | null>(null)

export function TranslationScope({ context, children }: TranslationScopeProps) {
  return (
    <ScopeContext.Provider value={context}>
      <span data-nativtongue-scope={context} style={{ display: 'contents' }}>
        {children}
      </span>
    </ScopeContext.Provider>
  )
}

export function useScope() {
  return useContext(ScopeContext)
}