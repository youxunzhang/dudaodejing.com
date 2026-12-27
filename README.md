# 读道德经 · dudaodejing.com

以中文阅读《道德经》为主的静态网站，提供八十一章原文、译文、注释、拼音跟读与朗读。

根首页 `/` 直接展示自选章节读经界面，原内容首页保留在 `/zh/explore/`；原中文首页 `/zh/` 永久重定向（308）至 `/`，静态托管提供 HTML 跳转后备。英文首页保留在 `/en/`。语言切换、canonical、hreflang 和站点地图均使用 `https://dudaodejing.com`；章节地址保持不变。

Cloudflare Worker 将 HTTP 请求永久重定向（308）至 HTTPS，并与旧首页、尾斜杠规则合并为一次跳转，保留查询参数。静态托管时应在托管平台开启强制 HTTPS；Cloudflare 可使用 SSL/TLS → Edge Certificates → Always Use HTTPS。

## Local development

```bash
npm install
npm run dev
```

Open `http://localhost:4321`.

## Build and preview

```bash
npm run build
npm run preview
```

The production site is emitted to `dist/` and can be deployed to Cloudflare Pages or any static host. Use `npm run build` as the build command and `dist` as the output directory.

Production's daily reading is updated by the bundled Cloudflare Worker on each request. Static hosting and `astro dev` / `astro preview` show the chapter selected at render/build time; use the Worker and `npm run check:daily` to verify daily rollover. The shared calendar helper is `src/data/daily-reading.ts`: the user selected 2026-12-06 as Chapter 34. The reading advances at midnight Asia/Shanghai (UTC+8), wraps from Chapter 81 to Chapter 1, and continues across calendar years. Cache lifetimes end no later than the next China midnight, and build-time asset validators are removed for the two changing pages.

The public `dudaodejing.com` domain is deployed by Cloudflare Workers Builds from GitHub `main`. Use `npm run build` then `npx wrangler deploy`; the tracked `wrangler.jsonc` selects the existing `dudaodejing-com` Worker, `dist/server/index.js`, and static assets in `dist/`. Keep this configuration so Wrangler does not automatically add an Astro server adapter or change the build output. The separate Sites deployment does not update this public domain. Verify the Cloudflare check and the public homepage/new routes after pushing; a successful Git push or local build alone does not mean the public website is updated.

The narration button in 一念之间 plays static Mandarin MP3s. After editing `src/data/yinian-stories.txt`, run `py scripts/generate-yinian-audio.py` with `edge-tts==7.4.2` installed and commit the new clips in `src/assets/yinian-voice/`. The build assembles these clips into tracks for each story path. Publishing uses the checked-in clips and does not call the speech provider.

## Content and configuration

- Chapters: `src/data/chapters.ts` (all 81 routes are generated from this one source)
- Topics: `src/data/topics.ts`
- Books: `src/data/books.ts`
- Articles: `src/content/articles/*.md`
- Site and integration settings: `src/config.ts`
- Chinese originals, notes, translations, and ancient commentaries: `/zh/daodejing/` and `/zh/daodejing/1/` through `/zh/daodejing/81/`
- Modern Chinese reading drafts: `src/data/tao-translations.ts`; AI-assisted editorial text, not a scholarly edition
- Public-domain Wang Bi (Chinese Wikisource) and Su Zhe (daodejing.org) source transcriptions: `src/data/tao-commentaries.generated.json`; import with `node scripts/import-tao-commentaries.mjs`. Existing Su Zhe records are reused unless `--refresh` is supplied. The importer excludes the reference site's modern translations and editorial notes.
- Validate all Chinese chapter records: `npm run check:readings` (also included in `npm run build`)
- Pinyin reading page: `/zh/pinyin/`, linked from the Chinese homepage and navigation. Server-rendered annotations use `src/data/tao-pinyin.ts`, with local classical pronunciation overrides and exact text matching against the existing audio subtitles. Validate with `npm run check:pinyin` (included in the build).

To edit a chapter, update its record in `src/data/chapters.ts`. To add a topic or book, add one record to the corresponding data file. To add an article, create a Markdown file in `src/content/articles` using the existing article as frontmatter and structure guidance.

## Chinese classics

- `/zh/live/`: dedicated camera presentation with a 9:16 portrait stage, optional landscape/fullscreen, native full-recording loop (on for each new session), simplified/traditional text and fitted type size. Operator controls stay outside the fullscreen capture stage. This standalone presentation intentionally omits the advertising loader so automatic overlays cannot cover the filmed text. It reuses the existing MP3 and source-checked subtitles; `npm run check:live-reader` checks every phrase against the pinyin timeline and all 81 chapter boundaries. Wake lock is requested during playback when supported; browsers/system policies may decline it.

- `/zh/questions/`: 100 editorial questions and answers across 10 life/reading scenes, with searchable server-rendered answers, chapter excerpts and direct reading links. Content is in `src/data/tao-life-questions.json`; excerpts reuse the source-checked chapter tags. Keep stable question IDs for shared links. `npm run check:questions` validates the content and is included in the build.

- `/zh/qingjing-jing/`: Qingjing Jing reading and audio. Displayed text lives in `src/data/qingjing-jing.json`, with a pinned Wikisource source. The first three sections are scripture and the last three are appended sayings from that transcription.
- `/zh/classics/`: Daoist classics directory, driven by `src/data/daoist-classics.ts`. External full-text links are labeled separately from local reading pages.
- Narration is a generated Mandarin voice, not a human or liturgical recording. To regenerate after changing the text: install `edge-tts==7.4.2` in Python, then run `py scripts/generate-qingjing-audio.py`. The script reads the same JSON as the page and writes `public/audio/qingjing-jing-xiaoxiao.mp3`. Recheck playback and the source transcription before publishing.

## Environment variables

Copy `.env.example` to `.env` when needed. `PUBLIC_SITE_URL` sets canonical URLs. Google Analytics, Search Console, and AdSense values are optional; empty values render no fake integrations or ad space.

## SEO

Canonical URLs, social metadata, JSON-LD, sitemap, and robots rules use the central site URL. Keep chapter titles and descriptions unique. Article slugs come from filenames.

Language counterparts are defined in `src/data/seo-locales.ts`: homepages, chapter directories, printable editions, and all 81 chapter pairs. Each page keeps its own canonical; hreflang links are reciprocal, and the header language switch keeps the same chapter. Chinese-only pages do not claim the English homepage as a translated equivalent.

`npm run build` audits all generated pages for unique metadata, canonical URLs, sitemap coverage, reciprocal hreflang, discoverable internal links, link anchors, image assets and JSON-LD. `npm run check:seo` additionally tests permanent redirects and language routing against the built Worker. `npm run check:seo:live` checks representative deployed pages, redirects, missing-page status and the actual edge robots.txt response.

`npm run check:daily` runs the built Worker in workerd through Miniflare, covering China midnight, the Chapter 34 anchor, leap days, the 81-to-1 cycle, year continuity, homepage/daily-page consistency, conditional requests and audio Range passthrough. Topic-specific editorial guides live in `src/data/topic-reading-guides.ts`; keep quotations tied to the linked original and label explanations as interpretations.

The GSC screenshots supplied on 2026-12-06 show 135 clicks / 3,927 impressions in 28 days, and 220 clicks / 6,985 impressions in the rolling three-month view. The indexing report (updated 2026-11-30) separates 148 alternate pages with proper canonical tags, 16 redirects, and 2 crawled-but-not-indexed pages. Examples of alternates are `/zh/compare/?chapter=N`: the interactive tool consolidates to `/zh/compare/`, while each `/zh/daodejing/N/` chapter has its own canonical and server-rendered edition comparison. Do not remove this consolidation to force tool parameters into the index. The two crawled-but-not-indexed URLs have not yet been supplied; investigate their actual URLs before changing index directives.

The GSC screenshots supplied on 2026-12-10 show 147 clicks / 4,461 impressions over 28 days and 250 clicks / 7,904 impressions, 3.2% CTR and average position 11.9 over three months. The English chapter directory accounts for 42 clicks in the 28-day view; Chinese-and-English reading and book selection appear among the query/page opportunities. These are overlapping rolling windows, not evidence that any single change caused the increase. This round adds server-rendered Chinese/English chapter examples and direct directory links, an expanded editorial guide to Chapter 1, verifiable reading-copy sources and comparison guidance on `/books/`, and chapter-specific links back to the Chinese life questions. The latest indexing totals are 174 indexed / 170 excluded, without an updated reason breakdown; do not treat all exclusions as failures or assume they share the earlier causes.

Cloudflare can prepend managed crawler blocks even when `public/robots.txt` allows crawling. On 2026-12-02 the live response disallowed `Baiduspider` and `PetalBot`; the publishing OAuth session could not read/write Bot Management settings. Review the domain's Security → Settings → AI Crawler and Agent access policies / Bot Preference Sync in an authenticated dashboard, allow search crawlers, then rerun the live check. Editing only the origin wildcard rule does not remove these edge-injected blocks. This is separate from the website deployment.

## Affiliate links

Book purchase URLs live only in `src/data/books.ts`. Empty URLs are intentionally hidden. Add a real affiliate disclosure and verified merchant links before enabling them.

## Chinese SEO and measurement

The homepage declares one `WebSite` identity, 读道德经. Chinese pages use the same brand and direct canonical breadcrumb URLs. The chapter directory owns the full-text search intent, while pinyin, audio, print, comparison and book pages serve their specific tasks. See [the keyword and rollout plan](docs/seo-plan.md).

`PUBLIC_GTM_ID` defaults to `GTM-P7B6J4VL`. The shared component installs the supplied asynchronous GTM snippet on normal pages and both standalone audio pages. With GTM enabled, the old standalone GA loader is suppressed. Set `PUBLIC_GTM_ID=` explicitly to disable GTM; GA retains its previous English-page fallback. Container tags and publication must be checked in Tag Manager / Tag Assistant after deployment; installing the container alone does not establish that GA4 events are being recorded.

The SEO audit also checks the site's structured identity, canonical breadcrumb destinations, asynchronous GTM loading and simultaneous GA/GTM loaders.

## Chapter reader

`/` provides the Chinese chapter-reader homepage (the former `/zh/reader/` URL permanently redirects to `/` while retaining query parameters; browsers carry chapter fragments across the redirect). `/zh/explore/` retains the previous content homepage as a site directory. The reading workspace comes with an 81-chapter sidebar, sentence playback, contextual pinyin, simplified/traditional text, chapter-level modern Chinese translation, adjustable type and speed, single-chapter stop, looping and continuous play. It reuses the existing MP3 and subtitle-derived timing. Translation is shown for the whole chapter rather than claiming sentence-by-sentence alignment between different editions.

Chapter links use `#chapter-N`; an explicit link overrides a different saved chapter. Reloading the same chapter restores its saved offset without autoplay. Preferences and progress are stored locally under `dudaodejing-chapter-reader-v1`; denied or full storage does not prevent reading. Without JavaScript all 81 chapters remain readable and the native audio control plays the full recording. `npm run check:reader` verifies complete source text, character/pinyin alignment and audio boundaries for all 81 chapters, and runs as part of `check:data` / build.

## Mobile chapter playback

The reader must confirm a decoded, completed seek before audible playback. `AudioSeekGate` keeps the media element muted while locating the chosen chapter, retries ignored early seeks on readiness events, preserves the prior mute preference, and pauses on timeout. `play()` remains directly inside the user gesture for mobile browser policies. Chapter selection, cancellation, progress saving and end-of-chapter timers do not consume an unconfirmed media position. The homepage audio preloads metadata and uses inline playback.

Workers Static Assets ignores Range requests by default ([Cloudflare limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/#range-requests)). `src/worker/audio-range.ts` serves single byte ranges for `/audio/*.mp3` as 206 responses with Content-Range, Content-Length and Accept-Ranges. Known-length assets are streamed and cancelled once the selected bytes have been delivered, without buffering the full recording. HEAD, validators, unsatisfiable ranges, errors and existing partial responses are preserved appropriately.

`npm run check:audio` covers byte-exact ranges plus a simulated mobile engine that ignores early seeks and resets to Chapter 1 at first play. It tests Chapters 1, 49 and 81, stale events, cancellation and safe failure. The live SEO check also probes the deployed MP3's first two bytes and a later byte range; local tests alone do not verify the deployed edge response. A real WeChat/mobile-device check remains necessary after deployment.
