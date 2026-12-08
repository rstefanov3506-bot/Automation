# Noxlytics — project memory

Read this first, every session, before touching anything.

Business-level status (n8n migration to the home i5, license decision,
client-separation rules, next steps across chats) lives in the claude.ai
Project "Webdesign" doc `claude/START-HERE.md` - read it via the Projects
tool (`project_read`) at the start of a session, and update it when a step
is done or a decision is made. This file stays about the site's code.

## What this is

B2B AI-automation-agency marketing site ("Noxlytics") for Rumen Stefanov
(runs Webtopix, a Bulgarian digital agency). Rumen has **no Next.js/Vercel
experience** — Claude does all code changes, verification, git commits
and pushes directly, without being asked each time. Communication style:
direct, technical, no filler, no unnecessary costs/signups.

Repo: `rstefanov3506-bot/Automation` (GitHub renamed it from `automation`
to `Automation` — old remote URL still works, git just prints a notice).
Stack: Next.js 16 App Router + Turbopack, Tailwind CSS v4, GSAP
(ScrollTrigger, quickTo/quickSetter, gsap.context for cleanup).
**Builds use webpack (`npm run build` = `next build --webpack`, 2026-11-27):**
Turbopack's build dies on Hostinger (its PostCSS loader runs in a separate node
process that the shared host kills). Tailwind is wired through the standard
`postcss.config.mjs` + `@tailwindcss/postcss`, which works for both webpack
builds and Turbopack dev. Do NOT go back to the `@tailwindcss/turbopack`
loader rule in next.config: webpack ignores it and the site ships without CSS.

**Hosting (2026-11-28): Hostinger Business, Node.js Web App** deployed from
GitHub `main` (auto-deploy on every push, build = `npm run build`). DNS stays in
Cloudflare: `A @ 46.202.142.109` (Proxied since 2026-12-03, SSL Full - switched while chasing Meta's 403; was DNS only, revert is one click), `www` proxied + Cloudflare redirect
rule www -> apex (301). Env vars live in Hostinger (5: SITE_URL, Turnstile x2,
n8n webhook URL + secret). Vercel is gone - ignore older Vercel mentions below.
Hostinger shares the account with Rumen's WordPress sites: never put client
data or extra secrets here. NEXT_PUBLIC_* values are inlined at build time, so
changing one in Hostinger needs a redeploy.

**Consent + legal pages (2026-11-28):** `lib/consent.ts` (Consent Mode v2
"basic": defaults denied, GTM loads ONLY after consent, choice in localStorage
`nox-consent` for 12 months, COOKIES list = source of the cookie policy table),
`components/ConsentBanner.tsx` (accept/reject equally prominent, settings with
2 categories, footer "Cookie settings" reopens it, withdrawing clears tracking
cookies + reloads). Everything is OFF until `NEXT_PUBLIC_GTM_ID` is set in
Hostinger (then redeploy). GA4 / Google Ads / Meta Pixel live as tags INSIDE GTM
(no separate gtag code - avoids double counting); each tag must require
analytics_storage or ad_storage in GTM consent settings. When a new tag adds
cookies, add them to COOKIES. Pages: /terms, /cookies (lib/legal.ts),
/faq (+FAQPage JSON-LD), /about, /contact (lib/pages.ts), all with /en mirrors;
`LegalPage` renders privacy/terms/cookies.
**IDs (2026-12-08):** GTM account "Noxlytics" 6436220698, container
`GTM-NM4KN9KB` (v2 published: one Google tag G-7WJ6NKBWWH on
Initialization - All Pages, requires analytics_storage). GA4 account
"Noxlytics" 419357844, property noxlytics.com 568290622, web stream
16506705470, event retention 14 months. Hostinger env
`NEXT_PUBLIC_GTM_ID=GTM-NM4KN9KB` + redeploy turns banner + GTM on.
`MARKETING_ENABLED=false` (lib/consent.ts, 2026-12-08): banner/policies offer
statistics only, ad_storage stays denied, ad cookie rows hidden. Adding a
Google Ads/Meta tag = flip it, bump CONSENT_VERSION, restore ad lines in
legal.ts/privacy.ts. Live check 08.12: no Google requests before consent,
GA4 collect + _ga after "accept". Company address lives in
`lib/privacy.ts` `company`. Security headers (HSTS, nosniff, XFO DENY,
Referrer-Policy, Permissions-Policy, CSP without script-src) in next.config.

## Standing operational constraints (do not relearn these the hard way)

1. **Dev server hot-reload is unreliable in this sandbox.** After any edit
   batch, kill existing `next dev` processes and start a fresh one on a
   new port before verifying. Plain `cmd &` backgrounding is flaky here
   (random exit 144s); the pattern that works reliably:
   ```bash
   setsid nohup npx next dev -p <PORT> > /path/to/scratchpad/dev.log 2>&1 < /dev/null &
   disown
   ```
   Then `sleep 6; curl -s -o /dev/null -w "%{http_code}\n" http://localhost:<PORT>/`
   to confirm it's up. `pgrep -af "node .*next dev"` to find stray
   processes before killing (avoid `pkill -f "next dev"` — it can match
   and kill the wrapping shell itself and throw a confusing exit 144).

2. **Non-ASCII characters (em dashes, etc.) anywhere in `globals.css`,
   including comments, silently truncate the CSS** (a Lightning
   CSS/Tailwind v4 compiler bug). Always use plain hyphens there.

3. **Claude-in-Chrome cannot reach localhost in this sandbox** (separate
   network namespace — confirmed repeatedly: `Frame with ID 0 is showing
   error page` / `ERR_CONNECTION_REFUSED`). It *can* reach real external
   sites fine (used it successfully against jeton.com). For all
   localhost visual verification, use **Playwright directly via Bash**
   instead (Chromium + Playwright are pre-installed, works from any
   directory, `chromium.launch()` needs no extra options) — write a
   small script to `scratchpad/`, screenshot, `Read` the PNG.

4. **The shell's own network egress is restricted** to npm/pip
   registries and GitHub only. Anything else (a tool's internal
   Puppeteer hitting an arbitrary URL, `curl` to a random domain) gets
   blocked (`ERR_TUNNEL_CONNECTION_FAILED` / proxy 403). This is why
   `designlang`'s own CLI can't extract external sites from the shell —
   had to do it manually via Claude-in-Chrome + `javascript_tool`
   computed-style sampling instead (see the extract-design skill note
   below).

5. **Impeccable's `detect` on a URL must run as the non-root `claude`
   user** (Chromium/Puppeteer refuses `--no-sandbox`-less launch as
   root). Pattern:
   ```bash
   su claude -c "cd /home/claude/automation && IMPECCABLE_BIN=/home/claude/.impeccable/bin/0.1.18/impeccable ./.claude/skills/impeccable/scripts/impeccable detect --json http://localhost:<PORT>/"
   ```
   The engine binary is pre-copied to `/home/claude/.impeccable/bin/...`
   for this user (root's `~/.impeccable` is 0700, unreachable to
   `claude`).

6. **Before every commit**: `npx tsc --noEmit`, then `npx next build`,
   both clean. Delete `tsconfig.tsbuildinfo` first (gitignored, but it
   gets regenerated and clutters `git status` if not removed).

7. **Git workflow**: commit and push directly to `main` after each
   verified change — Rumen can't do this himself. Use real commit
   messages explaining *why*, not just *what*. Standard attribution
   trailer goes on every commit per the session's system reminder.

## Current design system (`src/app/globals.css`)

CSS custom properties, redefined under `.dark`:
`--background / --foreground / --surface / --border / --accent /
--accent-rgb / --accent-contrast / --muted`.

- Dark mode base is **Nox Night** from the brand guidelines: `--background`
  `#0a0d12`, `--surface` `#141922` (blue-tinted night, deliberately not
  cyberninjas' green-black). Contrast checked: text 17.8:1, muted 7.8:1,
  accent 10.1:1 on background. Light mode unchanged.
- **Palette = "Nox Sunrise"** (chosen by Rumen 2026-10-30, replacing the
  emerald look he found too dull): `--accent` orange `#c2410c` light /
  `#ff8a4c` dark (`--accent-contrast` `#fff` / `#1a0b02`); aurora blobs
  orange + pink `rgba(236,72,153)` + violet `rgba(139,92,246)`. All AA:
  dark accent 8.3:1 on bg, ink on accent button 8.2:1, light accent 5.0:1 on
  paper, white on light accent 5.2:1. Re-check contrast before any change.
- `--muted` is the foreground ink at reduced opacity
  (`rgba(fg, 0.68)` light / `0.65` dark), **not** a separate gray hex —
  jeton.com-inspired single-ink pattern, same contrast as before (~7:1).
- Hero h1 is plain solid text (the old ScrollFillHeading outline-until-scroll
  effect was deleted: it made the key line hard to read).
- `.gradient-text` is a **solid** accent color, not an actual gradient
  (deliberate — gradient-clip text reads as generic AI-template
  polish). Misleading class name, intentionally kept.
- `.shadow-accent` is a soft two-layer brand-tinted shadow
  (`rgba(var(--accent-rgb), 0.25/0.15)`) for the one or two elements
  that should read as the "lifted focal point" (highlighted pricing
  tier, hero dashboard mock) — don't apply it everywhere, it's meant to
  be rare.
- Headings h1-h3: **Rubik Variable** via `--font-display`
  (`@fontsource-variable/rubik`), warmer/rounder, normal Bulgarian letterforms.
  Unbounded was tried and rejected - with lang="bg" it renders Bulgarian
  cursive-style forms and the hero line became unreadable.
- Body font: **Onest Variable**, self-hosted via `@fontsource-variable/onest`
  (imported in `layout.tsx`, first in `--font-sans`). Chosen for proper
  Cyrillic; deliberately not Sofia Sans (cyberninjas' signature). Not
  `next/font/google` - that fetches from Google at build time, which the
  sandbox blocks.
- `--pop` `#a78bfa` / `--pop-contrast` `#1e1033` (both themes, Tailwind
  `bg-pop text-pop-contrast`, 6.6:1): rare secondary accent, replaced the
  amber `--ember` once orange became the main accent. Used ONLY on the pricing
  "most popular" badge. Fill only, never as text on light (2.6:1).
- Mono: **JetBrains Mono Variable** (`@fontsource-variable/jetbrains-mono`,
  `--font-mono`). Functional only: `.label-mono` (uppercase 12px 500
  +0.08em) for eyebrows, plus step numbers (01-04), dashboard title,
  statuses and timestamps in the hero mock. Never for headings or body.
- `.edge-light` = 1px inset top highlight on cards (light/dark variants,
  combined variant with `.shadow-accent`). Applied to automations/trust
  cards, hero dashboard, goals panel, ROI card. Do not add it to elements
  using Tailwind `ring-*` (both use box-shadow, they clobber each other).
- Headings (`h1/h2/h3`) are `font-semibold` (600) sitewide, not
  `font-bold` — hierarchy comes from size. Price/stat *figures* (not
  headings) keep `font-bold` for emphasis.

## Brand assets

- Logo (Path N draft): `brand/logo/` - SVG symbol/lockup (dark+light),
  favicon SVGs: `noxlytics-favicon.svg` (full 3-node symbol on a rounded
  Nox Night tile, Rumen's choice) and `noxlytics-favicon-16.svg` (simplified N
  for the 16px frame only - hybrid agreed 2026-10-30), preview PNG; rebuild with
  `node brand/logo/generate.mjs <outdir>` (needs opentype.js +
  @fontsource/onest in a scratch dir). Still a draft pending Rumen's sign-off
  (open question: drop the bottom-left node so it reads less like a note).
- On-site logo: `src/components/LogoMark.tsx` - inline, theme-aware SVG
  (line = currentColor, result node = `--accent`, hollow nodes filled with
  `--background`) + lowercase `noxlytics` text in Onest, used in
  `SiteHeader` (28px) and `SiteFooter` (20px). Keep its geometry in sync with
  `brand/logo/generate.mjs` if the symbol changes.
- Share/icons: `node brand/og/generate.mjs` (repo root) renders
  `public/og-bg.png`, `public/og-en.png` (referenced explicitly by
  `pageMeta()` - NOT the opengraph-image file convention, because page-level
  openGraph objects dropped the inherited file image on subpages),
  `apple-icon.png` (opaque tile, iOS needs it), `src/app/icon.svg` = copy of
  `brand/logo/noxlytics-favicon-adaptive.svg` (TRANSPARENT, Rumen's request
  2026-10-30; follows the browser theme via prefers-color-scheme inside the
  SVG, hollow nodes cut with a mask) and `favicon.ico` = transparent raster
  fallback in light-theme colors. This supersedes the earlier hybrid
  tile/simplified-16px favicon. Re-run after any logo change. Root layout sets `metadataBase` from `NEXT_PUBLIC_SITE_URL`, falling
  back to Vercel's production URL - set that env var when the domain is live.

## SEO / indexing

- `src/lib/site.ts`: `siteUrl` (NEXT_PUBLIC_SITE_URL, else Vercel prod URL)
  and **`allowIndexing` = the single go-live switch**
  (`NEXT_PUBLIC_ALLOW_INDEXING=true` in Hostinger env). Default false (Rumen,
  2026-10-30: keep out of Google for now) -> sitewide meta noindex,nofollow
  (root layout) AND `robots.txt` Disallow: /. Both flip together.
- **One domain, path-based languages (2026-11-25):** `noxlytics.com` serves
  Bulgarian at `/` and English under `/en`. The old `src/proxy.ts` rewrote
  every `.com` request to `/en` (a .com=EN/.bg=BG split), which made the
  Bulgarian site unreachable on noxlytics.com and contradicted the canonical/
  hreflang URLs - deleted. If `noxlytics.bg` is bought later, it 308-redirects
  to `noxlytics.com` (Vercel domain redirect), no host-based rewrites.
- **Two root layouts (2026-11-27):** `app/(bg)/layout.tsx` (lang="bg") and
  `app/(en)/layout.tsx` (lang="en", routes under `app/(en)/en/...`), both
  render `components/RootShell.tsx` (fonts, globals.css, theme script,
  background). There is NO `app/layout.tsx`. Unmatched URLs ->
  `app/global-not-found.tsx` (bilingual, needs `experimental.globalNotFound`
  in next.config). Switching bg<->en is a full page load (different root
  layouts) - expected. Root metadata per language: `rootMetadata()` in
  `lib/site.ts`.
- Every page uses `pageMeta(bgPath, locale, {title?, description?})` from
  `lib/site.ts`: absolute canonical + hreflang + full openGraph incl. og:url
  and og:image. Next normalises the home URL to `https://noxlytics.com` (no
  slash) everywhere; sitemap matches.
- Every page declares canonical + hreflang (bg root / en under /en,
  x-default = bg) via `alternates()`. `sitemap.xml` lists only pages with real
  content (/, /automations + en mirrors) with hreflang incl. self.
- `/pricing` and `/contact` (bg+en) carry `noindexRobots` permanently until
  they get real content; add them to `sitemap.ts` PAGES when filled.

## Site structure

- Hero visual is `FlowHero.tsx`: a 2D-canvas "automation run" along the Path N
  logo (trigger -> agent -> result), cycling 3 scenarios from `content.flow`.
  Replaced the static dashboard mock + its parallax cards (IdleFloat,
  TiltCard, ParallaxFloat deleted). Budget rules: no libs/assets, particle
  count scales with panel area, DPR<=2, stops off-screen/tab hidden (verified
  0 redraws off-screen), reduced-motion = static finished frame, re-reads
  theme colors on toggle. Keep its N geometry in sync with LogoMark.
- Perf lesson (measured): animated `filter: blur()` blobs + `backdrop-filter`
  over them were the hero's real cost (15 fps in software render vs 39 after).
  Aurora blobs are now radial gradients (`.aurora-blob`); don't reintroduce
  big animated blur filters or backdrop blur over moving layers.
- Hero is `min-h-[88svh]` (was full screen), columns 1.1fr/0.9fr, flow panel
  capped at 420px. Background particle field (`HeroParticles`) is theme-aware:
  stronger alpha in light mode (was invisible there), re-reads on toggle.
- `IntegrationsMarquee` (right under the hero): two pure-CSS infinite rows in
  opposite directions (track holds the list twice, slides -50%; verified
  seamless), hover pauses, edge fade mask, reduced-motion = static wrapped
  chips. Deliberately labelled "tools we connect" (NOT client logos - we have
  no clients yet, same honesty rule as testimonials) and rendered as our own
  name chips, no third-party logo artwork. Dot colors = AI (accent) /
  automation (pop) / business tools (muted) / social (pink), with a legend.
  Brand logos (e.g. from simpleicons.org) were requested and declined: no
  third-party trademark logos in the site, name chips only.
- Homepage order: Hero -> IntegrationsMarquee -> ProblemsSection (x before / check after
  columns) -> ScrollWordsText statement -> GoalsSection (intent tabs) -> Automations teaser
  -> Trust (4 steps: audit, build, training, support+monthly report) -> RoiCalculator
  -> Pricing teaser -> Contact teaser (`id="audit"`).
- **Main CTA = free 30-minute audit (2026-11-27, from the synkt.ai analysis):** header,
  hero primary button, Goals/ROI/Pricing CTAs all point to `/#audit` (`/en#audit`), the
  homepage form. `/contact` is still a skeleton, so nothing should link there except nav.
- `ScrollWordsText`: synkt-style statement whose words brighten with scroll (GSAP scrub,
  NOT pinned, reduced-motion = fully lit, full text in DOM).
- **Dark theme is the default** (Rumen, 2026-11-27): `<html class="dark">` server-side +
  theme script `stored ? stored === 'dark' : true`. The toggle still works and persists.
- `public/llms.txt`: factual summary for AI search (services, process, prices, company,
  privacy). Keep prices/process in sync with `content.ts`.
- `/`, `/automations`, `/pricing`, `/contact` (Bulgarian, primary) +
  `/en/*` mirrors. Content lives in `src/lib/content.ts` (bg/en objects,
  manually duplicated — not a keyed i18n system; fine for now, a future
  maintenance risk if copy drifts).
- **Service scope (Rumen, 2026-10-30):** NO Econt, Speedy, Microinvest or
  CRM-system work - he hasn't built them and won't promise them. Leads =
  simple n8n flows (form -> sheet -> Telegram alert -> follow-up email).
  Alert copy says "Telegram, Viber or email" (Viber bots cost 100 EUR/mo, so
  Viber only if the client pays for the bot). Removed
  from all copy, goals tab 3 (now "content on autopilot"), hero flow scenario
  2 (now "new article"), marquee and metadata. Don't reintroduce them.
  Update 2026-11-27: CRM as a service is now a YES in principle, but only after
  Noxlytics' own CRM has run for 2+ weeks - until then CRM stays OUT of site copy.
- Automations catalogue lives in `content.automations.items` (6 areas, each
  `name/desc/list`). Homepage = teaser (3 examples per area + "see all"),
  `/automations` + `/en/automations` = full lists + contact form (filled
  2026-10-30 at Rumen's request).
- `/pricing` and
  `/contact` are still `PageSkeleton` placeholders — **this is
  intentional**, Rumen explicitly deferred filling them in
  ("после ще ги пълним със съдържание"). Don't "fix" this unprompted;
  wait for him to ask.
- `ContactSection`/`PricingSection`/`AutomationsSection` components
  already support a non-teaser (full page) render path for when that
  content does get filled in later.

## Installed tooling

- **Impeccable** (`.claude/skills/impeccable/`) — design-audit skill,
  62 deterministic "AI slop" detector rules + `/impeccable critique`
  (dual-sub-agent design review + detector), `/impeccable polish`,
  `/impeccable quieter`, etc. Snapshots persist to `.impeccable/critique/`.
  Latest run: **17/32** Design Health Score (2026-10-29,
  `.impeccable/critique/2026-10-29T18-53-15Z__localhost.md`) — all 5
  priority issues from that run are now fixed (see History). Re-run
  `/impeccable critique` to get an updated score before deciding what's
  next.
- **extract-design** (`.claude/skills/extract-design/`, wraps the
  `designlang` CLI) — pulls a *reference* site's design language
  (palette, type, spacing, radii, shadows). Its own Puppeteer browser
  can't reach external sites from this sandbox (constraint #4 above),
  so extraction has to go through Claude-in-Chrome + manual
  computed-style sampling instead of the automated `npx designlang`
  pipeline. Already used once against jeton.com; patterns from that run
  are now partially applied to the site (see History).
- **react-bits** (`.mcp.json`, `reactbits-dev-mcp-server`, MIT + Commons
  Clause: free to use inside our sites, not to resell the components
  themselves). Tested 2026-10-30: the MCP server starts and its catalogue
  tools work (`list_categories`, `list_components`, `search_components`),
  but `get_component` fails - it pulls code via the unauthenticated GitHub
  API, which is rate-limited from this sandbox's shared IP, and its
  reactbits.dev scraper fallback is blocked by egress. It accepts
  `GITHUB_TOKEN` / `GITHUB_PERSONAL_ACCESS_TOKEN` env if ever needed.
  **Working path, no token:** shallow `git clone
  https://github.com/DavidHDev/react-bits` into scratchpad and copy from
  `src/ts-tailwind/<Category>/<Name>/<Name>.tsx`. Check each component's
  imports first: many need `motion/react`, `ogl`, `three` or
  `@hugeicons/react` - prefer zero-dependency ones or port to GSAP, which
  we already ship. Nothing installed into the site yet.
- **seo-audit** (`.agents/skills/seo-audit/`, symlinked into
  `.claude/skills/`; from coreyhaines31/marketingskills via `npx skills add`,
  tracked in `skills-lock.json`). Markdown only (SKILL.md + references incl.
  local SEO / Google Business Profile, title tags, international SEO with a
  Next.js hreflang caveat); reviewed 2026-10-30, no scripts. Overlaps the
  session-level `marketing:seo-audit`; prefer this one inside the repo.
- Considered but **not installed**: GSAP AI Skills (deferred, not
  requested again since).

## History (chronological, most recent first)

- **Meta app pages + robots (2026-12-03):** `/data-deletion` + `/en/data-deletion`
  (`lib/legal.ts` `dataDeletion`) for the Meta app "Noxlytics Publisher" (n8n
  posts to our own FB Page). robots.txt keeps `*` on Disallow but gives each
  Meta crawler (facebookexternalhit, Facebot, meta-externalagent,
  meta-externalfetcher) its own `Allow: /` group. Meta's Sharing Debugger
  reported 403 for every URL, even /robots.txt, while origin and Cloudflare
  served 200 - that 403 is Meta's own robots verdict, and Meta caches
  robots.txt, so changes show up there with a delay.

- **/admin removed (2026-12-01, Rumen):** the site's internal run_log dashboard
  (password + TOTP, Neon role site_reader, `postgres` dependency) is gone -
  the client dashboard `/automations` in the CRM (app.noxlytics.com) replaces
  it. The site no longer talks to Neon at all. Don't bring it back.
- **Contact form is real now (2026-11-25):** `ContactForm` POSTs to
  `src/app/api/contact/route.ts` -> honeypot (`website`) -> Cloudflare
  Turnstile verify (`Turnstile.tsx`, explicit render, single-use token reset
  after a failed submit) -> POST to the n8n webhook on Rumen's i5 via
  Cloudflare Tunnel (`hooks.noxlytics.com`, only `^/webhook/` is routed).
  n8n flow `NOX | Запитване от сайта`: Google Sheet + Telegram + auto-reply
  from hello@noxlytics.com via Brevo SMTP. Env (Vercel, Production):
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`,
  `N8N_LEAD_WEBHOOK_URL`, `N8N_LEAD_WEBHOOK_SECRET` (header
  `X-Noxlytics-Secret`). If n8n is down the route returns 502 and the form
  shows the hello@ fallback. The auto-reply never echoes the visitor's
  message (otherwise the form becomes a spam relay to arbitrary addresses).
  The sandbox can't reach challenges.cloudflare.com, so Turnstile itself is
  only testable on the live site.
- Applied cyberninjas-derived *patterns* (not styling): `GoalsSection`
  (4 goal tabs -> concrete automation flow -> pricing/contact CTAs, ARIA
  tablist with arrow keys, CSS fade, no scroll-jacking) and `RoiCalculator`
  (hours/week x hourly value x automatable share vs the highlighted tier's
  build+monthly price parsed from content.ts; client-side only, honest
  "estimate, not a promise" note). Plus Onest font and `.edge-light`.
- Manually extracted cyberninjas.ai (direct BG competitor) design language
  via Claude-in-Chrome into `design-references/cyberninjas.md`. Reference
  only: its palette/Sofia Sans are deliberately NOT adopted (too close to a
  competitor); only section patterns (intent tabs, ROI-style analyzer) are
  candidates.
- Added `reactbits` MCP server config (free, no signup).
- Applied 3 jeton.com-derived design patterns: opacity-based `--muted`,
  `font-semibold` headings sitewide, `.shadow-accent` on the highlighted
  pricing tier + hero dashboard mock. Also fixed an unrelated low-contrast
  advisory on `ContactForm` placeholders (browser-default gray instead
  of `--muted`).
- Installed `extract-design` skill; manually extracted jeton.com's
  design language via Claude-in-Chrome (automated CLI blocked by
  sandbox networking).
- Ran `/impeccable critique` on the whole site (dual-sub-agent: design
  review + detector). Score: 17/32. 5 priority issues found, all fixed
  one at a time per Rumen's request:
  1. **Mobile nav** — `SiteHeader` had no nav below `md:`. Added
     `MobileNav.tsx` (hamburger + slide panel).
  2. **Contact form** — was a bare `mailto:` link. Added
     `ContactForm.tsx`: validated name/email/message, success state,
     copy-to-clipboard email fallback. **Still routes through the
     visitor's own mail client** — a real backend send needs a free
     email API key (Resend/Formspree) from Rumen, not set up yet.
  3. **Hero motion overload** (8+ simultaneous animations) — deleted
     `FloatingShapes.tsx` (7 decorative looping SVGs), removed
     redundant `IdleFloat`-on-top-of-`ParallaxFloat` stacking on the
     two snippet cards, limited the sitewide particle canvas to home
     routes only via `SiteBackground.tsx` (was running fixed behind
     every page incl. empty skeletons).
  4. **No social proof** — Rumen confirmed no real client data exists
     yet, so **did not fabricate testimonials**. Added `TrustSection.tsx`
     instead: honest 3-step process + 3 already-true commitments
     (clear pricing, GDPR statement, 1-day response time).
  5. **Cursor opt-out** — `MouseDrone` forced `cursor: none` sitewide
     with no escape hatch. Added a small persistent toggle
     (bottom-right, low-opacity, localStorage-persisted).
- Installed Impeccable, fixed its first detector pass (12 findings:
  low-contrast accent color, fake `gradient-text`, `animate-pulse` dot,
  tiny text, orphan-word heading) — see earlier commits for details.
- Earlier: particle-field background, cursor-drone, scroll-fill
  headline + parallax hero cards (jeton.com-inspired, kept), a pinned
  automations stepper (tried, **explicitly rejected by Rumen, reverted
  — avoid pinned/scroll-jacking effects on that section again** unless
  he asks for it specifically).

Full detail for any of the above: `git log` (commit messages are
written to be self-explanatory) and `.impeccable/critique/*.md`.

- **Privacy policy + company footer (2026-11-27):** `/privacy` + `/en/privacy`
  render `lib/privacy.ts` via `components/PrivacyPolicy.tsx`. Controller:
  РУВЕСА ЕООД / RUVESA EOOD, EIK 202036157 (same company as petsbg.net),
  hello@noxlytics.com. Footer shows company + EIK + email + policy link;
  the form's consent note links to it. Processors listed: Vercel,
  Cloudflare, Google, Brevo (+ own server in BG). Telegram is deliberately
  NOT a recipient: the n8n Telegram alert must carry no personal data.
  Keep this text in sync with the real pipeline; not reviewed by a lawyer.

## Open / deferred items (don't start these unprompted)

- Filling in `/automations`, `/pricing`, `/contact` real content
  (explicitly deferred by Rumen).
- Using react-bits to actually add a component (verified working via git
  clone; nothing added yet).
- Re-running `/impeccable critique` to measure score improvement since
  17/32 (all 5 priority issues from that run are fixed, worth a fresh
  pass before picking the next thing).
