const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿ]/

// Generic words that say nothing about which mosque it is.
const LATIN_STOP = new Set(['masjid', 'masjed', 'mosque', 'jami', 'jamia', 'the', 'of', 'and'])
const ARABIC_STOP = new Set(['مسجد', 'جامع', 'الجامع', 'المسجد'])

/**
 * Monogram for a mosque avatar.
 * Latin: first letters of the last two meaningful words ("Masjid Al-Noor" → "AN").
 * Arabic: one letter, the first of the last word without its "ال" ("مسجد النور" → "ن");
 * a lone heh gets a tatweel so it renders in its readable form ("هـ").
 */
export function mosqueMonogram(name: string): string {
  const clean = name.trim()
  if (!clean) return '•'

  if (ARABIC.test(clean)) {
    const words = clean.split(/\s+/).filter((w) => !ARABIC_STOP.has(w))
    const last = (words[words.length - 1] ?? clean.split(/\s+/).pop() ?? clean).replace(/^ال(?=.{2,})/, '')
    const letter = Array.from(last).find((c) => ARABIC.test(c)) ?? Array.from(last)[0] ?? '•'
    return letter === 'ه' ? 'هـ' : letter
  }

  const words = clean
    .split(/[\s\-–—_.,/]+/)
    .filter(Boolean)
    .filter((w) => /\p{L}|\p{N}/u.test(w))
  const meaningful = words.filter((w) => !LATIN_STOP.has(w.toLowerCase()))
  const pool = meaningful.length > 0 ? meaningful : words
  const picked = pool.length >= 2 ? pool.slice(-2) : pool
  const letters = picked.map((w) => Array.from(w.replace(/^[^\p{L}\p{N}]+/u, ''))[0] ?? '').join('')
  if (pool.length === 1 && letters.length === 1) {
    return Array.from(pool[0]).slice(0, 2).join('').toUpperCase()
  }
  return letters.toUpperCase() || '•'
}
