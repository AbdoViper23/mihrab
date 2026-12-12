# Mihrab — Logo kit & usage

**Concept — Halaqa (الحلقة):** a mihrab arch made of people sitting together in a circle of learning.
The gold dot at the top is the sheikh at the front of the halaqa. *The community is what makes the mosque.*

## Colours (palette 2 · Night & Gold)
| Role | HEX | RGB | Use |
|---|---|---|---|
| Navy (primary) | `#1B2A4A` | 27 42 74 | Symbol dots, wordmark, header, primary buttons |
| Gold (accent) | `#D4A017` | 212 160 23 | The top dot, small highlights, focus rings. **Not for text on light backgrounds.** |
| Ivory (background) | `#F7F3EA` | 247 243 234 | Page background, reversed dots |

Contrast: navy on ivory ≈ 13:1 ✔ · gold on navy ≈ 6:1 ✔ · gold on ivory ≈ 2:1 ✘ (decoration only).

## Files
| Folder | File | When to use |
|---|---|---|
| `symbol/` | `mihrab-symbol.svg` | Default symbol on light backgrounds |
| | `mihrab-symbol-reversed.svg` | On navy/dark backgrounds (ivory dots + gold) |
| | `mihrab-symbol-navy.svg`, `-black.svg`, `-white.svg` | One-colour printing, stamps, embroidery |
| | `mihrab-symbol-small.svg` | **≤ 32 px** (7-dot cut — the 13 dots merge when small) |
| `lockup/` | `mihrab-horizontal(.svg / -reversed / -black)` | Header, website, documents |
| | `mihrab-stacked(.svg / -reversed)` | Square spaces, posters, splash screen |
| `web/` | `favicon.ico`, `icon.svg` | Browser tab (navy tile + 7-dot cut) |
| | `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | PWA manifest |
| | `apple-touch-icon.png` | iOS home screen |
| | `og-image.png` | Default link preview (WhatsApp, X, Telegram) |

## Rules
- **Clear space:** keep at least one dot-spacing (≈ the gap between two dots) empty around the logo.
- **Minimum size:** full symbol ≥ 40 px tall; below that use `mihrab-symbol-small.svg` or the navy tile icon.
- **Don't:** recolour individual dots, add more gold dots, rotate, stretch, add shadows/gradients, put the navy logo on dark photos (use reversed), or retype the wordmark in another font.
- **Wordmark:** IBM Plex Sans Arabic (SemiBold for "Mihrab", Bold for "مِحراب") — already outlined in the SVGs. The same family is the app's UI font (OFL licence).

## Add to the Next.js app (Dev A)
```
design/logo/kit/web/favicon.ico          → src/app/favicon.ico
design/logo/kit/web/icon.svg             → src/app/icon.svg
design/logo/kit/web/apple-touch-icon.png → src/app/apple-icon.png
design/logo/kit/web/og-image.png         → src/app/opengraph-image.png   (site-wide default; pages can override)
design/logo/kit/web/icon-192.png, icon-512.png, icon-maskable-512.png → public/icons/
design/logo/kit/lockup/mihrab-horizontal.svg, mihrab-horizontal-reversed.svg, symbol/mihrab-symbol.svg → public/brand/
design/logo/kit/tokens.css               → merge values into src/app/globals.css
```
In `app/manifest.ts`: `theme_color: '#1B2A4A'`, `background_color: '#F7F3EA'`, icons 192/512 + maskable 512 (`purpose: 'maskable'`).

## Notes
- Trademark: not cleared. Do a search (WIPO Global Brand Database, local registries) before production launch.
- Source of truth: the SVGs in this folder. Concept: Halaqa; palette: Night & Gold.
