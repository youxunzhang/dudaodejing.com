export const SITE = {
  name: '读道德经',
  domain: 'dudaodejing.com',
  url: import.meta.env.PUBLIC_SITE_URL || 'https://dudaodejing.com',
  description: '免费阅读《道德经》八十一章原文、白话译文与注释，支持拼音跟读、全文朗读和版本对照。',
  gaId: import.meta.env.PUBLIC_GA_ID || 'G-BXL73XZ9Z3',
  gtmId: import.meta.env.PUBLIC_GTM_ID ?? 'GTM-P7B6J4VL',
  googleVerification: import.meta.env.PUBLIC_GOOGLE_SITE_VERIFICATION || '',
  adsenseClient: import.meta.env.PUBLIC_ADSENSE_CLIENT || 'ca-pub-8794607118520437'
} as const;

export const nav = [
  ['Read Tao', '/en/'], ['Listen', '/daodejing/'], ['Image Maker', '/tools/tao-image-maker/'], ['Chapters', '/tao-te-ching/'], ['Print', '/print-tao-te-ching/'], ['Daily Tao', '/daily-tao/'],
  ['Topics', '/topics/'], ['Lao Tzu', '/lao-tzu/'], ['Taoism', '/taoism/'],
  ['Books', '/books/'], ['About', '/about/']
] as const;

export const zhNav = [
  ['自选读经', '/'], ['网站导航', '/zh/explore/'], ['原文译文', '/zh/daodejing/'], ['百问百答', '/zh/questions/'], ['拼音跟读', '/zh/pinyin/'], ['全文朗读', '/daodejing/'], ['直播朗读', '/zh/live/'], ['八十一章', '/zh/daodejing/#directory'],
  ['打印版', '/zh/print-daodejing/'], ['版本对照', '/zh/compare/'], ['书籍推荐', '/zh/books/'], ['古籍影印', '/zh/books/wang-bi-daodejing/'], ['制作经文图', '/tools/tao-image-maker/'], ['道德经共读', '/zh/gongdu/'], ['经典文库', '/zh/classics/']
] as const;
