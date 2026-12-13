'use client'

import { DirectionProvider as RadixDirectionProvider } from '@radix-ui/react-direction'

/** Tells every Radix primitive (tabs, menus, selects) the page direction, so RTL works without per-component `dir` props. */
export function DirectionProvider({ dir, children }: { dir: 'ltr' | 'rtl'; children: React.ReactNode }) {
  return <RadixDirectionProvider dir={dir}>{children}</RadixDirectionProvider>
}
