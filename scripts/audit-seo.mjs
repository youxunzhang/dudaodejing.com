import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));
const siteOrigin = 'https://dudaodejing.com';
const errors = [];
const pageData = new Map();
const nodes = (node, predicate) => [...(predicate(node) ? [node] : []), ...(node.childNodes || []).flatMap((child) => nodes(child, predicate))];
const attr = (node, name) => node.attrs?.find((item) => item.name === name)?.value;

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

function pagePath(file) {
  const path = relative(distDir, file).split(sep).join('/');
  if (path === 'index.html') return '/';
  if (path.endsWith('/index.html')) return `/${path.slice(0, -'index.html'.length)}`;
  return `/${path}`;
}

function firstMatch(html, pattern) {
  return html.match(pattern)?.[1]?.trim() || '';
}

function internalTarget(href) {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const url = new URL(href, siteOrigin);
  return decodeURIComponent(url.pathname);
}

async function targetExists(pathname) {
  if (pathname === '/') return true;
  const relativePath = pathname.replace(/^\//, '');
  const candidates = pathname.endsWith('/')
    ? [join(distDir, relativePath, 'index.html')]
    : [join(distDir, relativePath), join(distDir, relativePath, 'index.html')];
  for (const candidate of candidates) {
    try {
      if ((await stat(candidate)).isFile()) return true;
    } catch {}
  }
  return false;
}

const allFiles = await walk(distDir);
const htmlFiles = allFiles.filter((file) => file.endsWith('.html'));
const indexableFiles = htmlFiles.filter((file) => !file.endsWith(`${sep}404.html`) && !['/zh/', '/zh/reader/'].includes(pagePath(file)));
const titles = new Map();
const descriptions = new Map();
const canonicals = new Map();
const schemaDocuments = new Map();
const gtmContainers = new Map();

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const route = pagePath(file);
  if (['/zh/', '/zh/reader/'].includes(route)) {
    if (!/<meta[^>]*http-equiv="refresh"/i.test(html)) errors.push(`${route}: missing static redirect fallback`);
    continue;
  }
  const title = firstMatch(html, /<title>(.*?)<\/title>/is);
  const description = firstMatch(html, /<meta\s+name="description"\s+content="([^"]*)"/i);
  const canonical = firstMatch(html, /<link\s+rel="canonical"\s+href="([^"]*)"/i);
  const lang = firstMatch(html, /<html\s+lang="([^"]+)"/i);
  const h1Count = (html.match(/<h1(?:\s|>)/gi) || []).length;
  const doc = parse(html);
  const gtmScripts = nodes(doc, (node) => node.tagName === 'script' && attr(node, 'src')?.startsWith('https://www.googletagmanager.com/gtm.js?'));
  gtmContainers.set(route, gtmScripts.map(node => new URL(attr(node, 'src')).searchParams.get('id')));
  if (gtmScripts.length > 1) errors.push(`${route}: duplicate GTM loader`);
  if (gtmScripts.length) {
    if (gtmScripts[0].parentNode?.tagName !== 'head') errors.push(`${route}: GTM loader must be in the head`);
    if (attr(gtmScripts[0], 'async') === undefined) errors.push(`${route}: GTM must load asynchronously`);
    if (/googletagmanager\.com\/gtag\/js/.test(html)) errors.push(`${route}: GTM and standalone GA must not both load`);
    if (!html.includes("gtag('js', new Date())")) errors.push(`${route}: missing GTM dataLayer initialization`);
  }
  const allIds = nodes(doc, (node) => attr(node, 'id')).map((node) => attr(node, 'id'));
  if (allIds.length !== new Set(allIds).size) errors.push(`${route}: duplicate element IDs`);
  pageData.set(route, {
    lang,
    canonical,
    ids: new Set(allIds),
    links: nodes(doc, (node) => node.tagName === 'a' && attr(node, 'hidden') === undefined).map((node) => attr(node, 'href')).filter(Boolean),
    alternates: nodes(doc, (node) => node.tagName === 'link' && attr(node, 'rel') === 'alternate' && attr(node, 'hreflang')).map((node) => ({ lang: attr(node, 'hreflang'), href: attr(node, 'href') })),
  });
  const ogImages = nodes(doc, (node) => node.tagName === 'meta' && attr(node, 'property') === 'og:image');
  if (ogImages.length !== 1) errors.push(`${route}: expected one Open Graph image`);
  for (const node of ogImages) {
    const image = new URL(attr(node, 'content'), siteOrigin);
    if (image.origin === siteOrigin && !await targetExists(image.pathname)) errors.push(`${route}: missing social image ${image.pathname}`);
    if (image.pathname.endsWith('.svg')) errors.push(`${route}: use a raster social preview image`);
  }
  for (const node of nodes(doc, (node) => node.tagName === 'img')) {
    if (attr(node, 'alt') === undefined) errors.push(`${route}: image missing alt text`);
    const source = attr(node, 'src');
    if (source?.startsWith('/') && !await targetExists(new URL(source, siteOrigin).pathname)) errors.push(`${route}: missing image ${source}`);
  }

  if (!title) errors.push(`${route}: missing title`);
  if (!description) errors.push(`${route}: missing meta description`);
  if (!canonical) errors.push(`${route}: missing canonical`);
  if (!lang) errors.push(`${route}: missing html lang`);
  if (h1Count !== 1) errors.push(`${route}: expected 1 h1, found ${h1Count}`);

  if (file.endsWith(`${sep}404.html`)) {
    if (!/<meta\s+name="robots"\s+content="noindex, follow"/i.test(html)) errors.push('/404.html: missing noindex');
  } else {
    const expectedCanonical = `${siteOrigin}${route}`;
    if (canonical !== expectedCanonical) errors.push(`${route}: canonical is ${canonical}, expected ${expectedCanonical}`);
    if (title) {
      if (titles.has(title)) errors.push(`${route}: duplicate title also used by ${titles.get(title)}`);
      else titles.set(title, route);
    }
    if (description) {
      if (descriptions.has(description)) errors.push(`${route}: duplicate description also used by ${descriptions.get(description)}`);
      else descriptions.set(description, route);
    }
    if (canonical) {
      if (canonicals.has(canonical)) errors.push(`${route}: duplicate canonical also used by ${canonicals.get(canonical)}`);
      else canonicals.set(canonical, route);
    }
  }

  const hrefs = [...html.matchAll(/<a\b[^>]*\shref="([^"]+)"/gi)].map((match) => match[1]);
  for (const href of hrefs) {
    const target = internalTarget(href);
    if (target && !await targetExists(target)) errors.push(`${route}: broken internal link ${href}`);
  }

  for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gis)) {
    try {
      const schema = JSON.parse(match[1]);
      schemaDocuments.set(route, [...(schemaDocuments.get(route) || []), schema]);
    } catch {
      errors.push(`${route}: invalid JSON-LD`);
    }
  }
}

for (const [route, containers] of gtmContainers) {
  if (JSON.stringify(containers) !== JSON.stringify(gtmContainers.get('/'))) {
    errors.push(`${route}: GTM configuration differs from the homepage`);
  }
}

for (const [route, schemas] of schemaDocuments) {
  for (const schema of schemas) {
    if (['WebPage', 'CollectionPage'].includes(schema['@type']) && schema.url !== pageData.get(route)?.canonical) {
      errors.push(`${route}: structured page URL must match its canonical`);
    }
    if (schema['@type'] === 'WebSite' && (route !== '/' || schema.name !== '读道德经' || schema.url !== `${siteOrigin}/`)) {
      errors.push(`${route}: conflicting website identity`);
    }
    if (schema['@type'] === 'BreadcrumbList') {
      for (const [index, item] of schema.itemListElement.entries()) {
        if (item.position !== index + 1) errors.push(`${route}: invalid breadcrumb order`);
        if (!item.item) continue;
        const url = new URL(item.item);
        if (url.origin !== siteOrigin || !pageData.has(url.pathname) || pageData.get(url.pathname).canonical !== url.href) {
          errors.push(`${route}: breadcrumb must point directly to an indexable canonical page: ${item.item}`);
        }
      }
    }
  }
}
if ((schemaDocuments.get('/') || []).filter(schema => schema['@type'] === 'WebSite').length !== 1) {
  errors.push('/: expected one WebSite schema for the Chinese brand');
}

let localizedPageCount = 0;
for (const [route, page] of pageData) {
  for (const href of page.links) {
    if (!href.startsWith('/') && !href.startsWith('#')) continue;
    const url = new URL(href, `${siteOrigin}${route}`);
    const destination = pageData.get(url.pathname);
    if (destination && url.hash && !destination.ids.has(decodeURIComponent(url.hash.slice(1)))) errors.push(`${route}: missing link anchor ${href}`);
  }
  if (page.alternates.length) {
    localizedPageCount += 1;
    if (!page.alternates.some((alternate) => alternate.href === page.canonical)) errors.push(`${route}: hreflang must include this page`);
    if (new Set(page.alternates.map((alternate) => alternate.lang)).size !== page.alternates.length) errors.push(`${route}: duplicate hreflang languages`);
    for (const alternate of page.alternates) {
      const url = new URL(alternate.href);
      const destination = pageData.get(url.pathname);
      if (url.origin !== siteOrigin || !destination) errors.push(`${route}: hreflang target does not exist: ${alternate.href}`);
      else {
        if (!destination.alternates.some((item) => item.href === page.canonical)) errors.push(`${route}: hreflang is not reciprocal: ${alternate.href}`);
        if (alternate.lang !== 'x-default' && alternate.lang.split('-')[0] !== destination.lang.split('-')[0]) errors.push(`${route}: hreflang does not match target language: ${alternate.href}`);
      }
    }
  }
}
for (let number = 1; number <= 81; number += 1) {
  for (const route of [`/zh/daodejing/${number}/`, `/tao-te-ching/chapter-${number}/`]) {
    if (!pageData.get(route)?.alternates.some((alternate) => alternate.lang.startsWith(route.startsWith('/zh/') ? 'en' : 'zh'))) errors.push(`${route}: missing chapter language counterpart`);
  }
}

const reachable = new Set(['/']);
const pending = ['/'];
while (pending.length) {
  for (const href of pageData.get(pending.shift())?.links || []) {
    if (!href.startsWith('/')) continue;
    const route = new URL(href, siteOrigin).pathname;
    if (pageData.has(route) && !reachable.has(route)) { reachable.add(route); pending.push(route); }
  }
}
for (const route of pageData.keys()) {
  if (route !== '/404.html' && !reachable.has(route)) errors.push(`${route}: orphan page has no crawlable path from homepage`);
}

const sitemap = await readFile(new URL('../dist/sitemap-0.xml', import.meta.url), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
const expectedUrls = indexableFiles.map((file) => `${siteOrigin}${pagePath(file)}`);
for (const url of expectedUrls) if (!sitemapUrls.includes(url)) errors.push(`${url}: missing from sitemap`);
for (const url of sitemapUrls) if (!expectedUrls.includes(url)) errors.push(`${url}: sitemap URL has no indexable HTML page`);

if (errors.length) {
  console.error(`SEO audit failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`SEO audit passed: ${indexableFiles.length} indexable pages, ${sitemapUrls.length} sitemap URLs, ${localizedPageCount} reciprocal hreflang pages; no orphan pages, broken links/anchors, missing images or invalid JSON-LD.`);
