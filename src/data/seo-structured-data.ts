import { SITE } from '../config';

export const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE.url}/#website`,
  name: SITE.name,
  alternateName: ['读道德经网', 'dudaodejing.com'],
  url: `${SITE.url}/`,
  description: SITE.description,
  inLanguage: 'zh-CN',
};

const chinesePages: Record<string, string> = {
  '/zh/explore/': '网站导航',
  '/zh/daodejing/': '道德经全文与译文',
  '/zh/pinyin/': '道德经拼音版',
  '/daodejing/': '道德经全文朗读',
  '/zh/compare/': '道德经版本对照',
  '/zh/print-daodejing/': '道德经打印版',
  '/zh/books/': '道德经书籍推荐',
  '/zh/books/wang-bi-daodejing/': '王弼注道德经影印本',
  '/zh/questions/': '道德经百问百答',
  '/zh/gongdu/': '道德经共读',
  '/zh/classics/': '经典文库',
  '/zh/qingjing-jing/': '清静经',
};

export function chineseBreadcrumbSchema(pathname: string) {
  const name = chinesePages[pathname];
  if (!name) return undefined;
  const paths = ['/'];
  if (pathname === '/zh/books/wang-bi-daodejing/') paths.push('/zh/books/');
  if (pathname === '/zh/qingjing-jing/') paths.push('/zh/classics/');
  paths.push(pathname);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: paths.map((path, index) => ({
      '@type': 'ListItem', position: index + 1,
      name: path === '/' ? SITE.name : chinesePages[path],
      item: new URL(path, SITE.url).href,
    })),
  };
}
