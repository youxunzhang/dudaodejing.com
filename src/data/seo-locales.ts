export interface AlternateLink { lang: string; href: string; }

// Only pair pages covering the same work and scope; do not point unrelated
// Chinese-only pages to the English homepage as an alternate translation.
export function localeAlternates(pathname: string): AlternateLink[] {
  const pairs = [
    ['/', '/zh/'],
    ['/tao-te-ching/', '/zh/daodejing/'],
    ['/print-tao-te-ching/', '/zh/print-daodejing/'],
  ];
  const englishChapter = pathname.match(/^\/tao-te-ching\/chapter-(\d+)\/$/);
  const chineseChapter = pathname.match(/^\/zh\/daodejing\/(\d+)\/$/);
  const number = Number(englishChapter?.[1] || chineseChapter?.[1]);
  if (Number.isInteger(number) && number >= 1 && number <= 81) {
    pairs.push([`/tao-te-ching/chapter-${number}/`, `/zh/daodejing/${number}/`]);
  }
  const pair = pairs.find((items) => items.includes(pathname));
  return pair ? [{ lang: 'en', href: pair[0] }, { lang: 'zh-CN', href: pair[1] }, { lang: 'x-default', href: pair[0] }] : [];
}

export function counterpartHref(pathname: string, isChinese: boolean): string {
  return localeAlternates(pathname).find((item) => item.lang === (isChinese ? 'en' : 'zh-CN'))?.href || (isChinese ? '/' : '/zh/');
}
