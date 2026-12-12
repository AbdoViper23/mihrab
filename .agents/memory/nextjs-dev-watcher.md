---
name: Next.js dev watcher on Replit
description: Prevents infinite webpack/Tailwind v4 recompile loops and chunk load errors on Replit
---

Exclude Replit internal directories (.local, .cache, .agents, .next, attached_assets) from both webpack watchOptions.ignored in next.config.ts and Tailwind v4 @source not directives in globals.css, and include process.env.REPLIT_DEV_DOMAIN in allowedDevOrigins.

**Why:** Replit continuously writes to .local/state/replit-crdt and .cache/replit/env inside the workspace root; without explicit ignores, Next.js 15 webpack + Tailwind v4 recompile every ~120ms, overwriting active chunks and causing browser SyntaxError / ChunkLoadError crashes. Multi-level Replit dev domains (e.g. *.kira.replit.dev) also need REPLIT_DEV_DOMAIN in allowedDevOrigins.

**How to apply:** Preserve these watchOptions.ignored, @source not, and REPLIT_DEV_DOMAIN entries whenever editing next.config.ts or globals.css.
