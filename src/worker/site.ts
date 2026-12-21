import { chapters } from '../data/chapters';
import { chapterReadingGuides } from '../data/chapter-reading-guides';
import { dailyReadingIndex, dailyReadingDate, dailyReadingDateKey, nextDailyReadingChange } from '../data/daily-reading';
import { serveAudio } from './audio-range';

interface Element {
  getAttribute(name: string): string | null;
  setInnerContent(text: string): void;
  setAttribute(name: string, value: string): void;
}
interface Rewriter {
  on(selector: string, handler: { element(element: Element): void }): Rewriter;
  transform(response: Response): Response;
}
declare const HTMLRewriter: new () => Rewriter;
interface Env { ASSETS: { fetch(request: Request): Promise<Response> } }

export function rewriteDailyReading(response: Response, now = new Date()): Response {
  const chapter = chapters[dailyReadingIndex(now)];
  const yesterday = chapters[dailyReadingIndex(new Date(now.getTime() - 86_400_000))];
  const tomorrow = chapters[dailyReadingIndex(new Date(now.getTime() + 86_400_000))];
  const fields: Record<string, string> = {
    date: dailyReadingDate(now), number: String(chapter.number), title: chapter.title,
    chinese: chapter.chinese, english: chapter.plainEnglish,
    reflection: chapterReadingGuides[chapter.number]?.practice || chapter.modernReflection,
    question: chapterReadingGuides[chapter.number]?.question || chapter.reflectionQuestion,
    'previous-label': `Yesterday · Chapter ${yesterday.number}`,
    'next-label': `Tomorrow · Chapter ${tomorrow.number}`,
  };
  const links: Record<string, string> = {
    full: `/tao-te-ching/${chapter.slug}/`, chinese: `/zh/daodejing/${chapter.number}/`,
    previous: `/tao-te-ching/${yesterday.slug}/`, next: `/tao-te-ching/${tomorrow.slug}/`,
  };
  const headers = new Headers(response.headers);
  // Asset validators describe build-time HTML, not this day's rewritten body.
  for (const name of ['etag', 'last-modified', 'content-length', 'content-encoding']) headers.delete(name);
  const midnight = nextDailyReadingChange(now);
  const ttl = Math.max(0, Math.min(300, Math.floor((midnight - now.getTime()) / 1000)));
  headers.set('Cache-Control', `public, max-age=${ttl}, must-revalidate`);
  headers.set('X-ReadTao-Reading-Date', dailyReadingDateKey(now));
  return new HTMLRewriter()
    .on('[data-daily-field]', { element(element) {
      const key = element.getAttribute('data-daily-field');
      if (key && key in fields) element.setInnerContent(fields[key]);
    } })
    .on('[data-daily-link]', { element(element) {
      const key = element.getAttribute('data-daily-link');
      if (key && key in links) element.setAttribute('href', links[key]);
    } })
    .transform(new Response(response.body, { status: response.status, headers }));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    let shouldRedirect = false;
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      shouldRedirect = true;
    }
    if (url.pathname.endsWith('/index.html')) {
      url.pathname = url.pathname.slice(0, -'index.html'.length);
      shouldRedirect = true;
    }

    if (['/zh', '/zh/', '/zh/reader', '/zh/reader/'].includes(url.pathname)) {
      url.pathname = '/';
      shouldRedirect = true;
    }

    const lastSegment = url.pathname.split('/').filter(Boolean).at(-1) || '';
    if (url.pathname !== '/' && !url.pathname.endsWith('/') && !lastSegment.includes('.')) {
      url.pathname += '/'; shouldRedirect = true;
    }
    if (shouldRedirect) return Response.redirect(url.toString(), 308);

    if (url.pathname.startsWith('/audio/') && url.pathname.endsWith('.mp3') && ['GET', 'HEAD'].includes(request.method)) {
      return serveAudio(request, env.ASSETS);
    }

    const daily = (url.pathname === '/en/' || url.pathname === '/daily-tao/') && ['GET', 'HEAD'].includes(request.method);
    if (!daily) return env.ASSETS.fetch(request);
    // Old static-asset validators must never turn a new day into a 304.
    const assetRequest = new Request(request, { method: 'GET' });
    for (const name of ['if-none-match', 'if-modified-since', 'range', 'if-range']) assetRequest.headers.delete(name);
    const response = await env.ASSETS.fetch(assetRequest);
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) return response;
    const rewritten = rewriteDailyReading(response);
    return request.method === 'HEAD' ? new Response(null, { status: rewritten.status, headers: rewritten.headers }) : rewritten;
  },
};
