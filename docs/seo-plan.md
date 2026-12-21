# 读道德经 SEO 优化与关键词分工

首页调整：根地址 `/` 现为自选章节读经页面；原来的阅读指引与工具总览保留在 `/zh/explore/`，旧 `/zh/reader/` 地址永久跳转至根首页。

检查日期：2026-12-19。目标：以中文读者为主，让读经、理解、跟读、听读和打印各自有清楚的入口。默认关注 Google 自然搜索，同时保留百度站点地图。

## 证据与边界

- 实测当前域名首页、全文目录、第一章、朗读页、robots.txt、sitemap-index.xml 与 sitemap-0.xml；主要页面返回 200，canonical 使用 dudaodejing.com，robots 允许抓取，站点地图包含 203 个 URL。拼音页的一次网络请求失败，不能据此认定页面长期不可访问。
- 查询“道德经 全文 原文 译文 拼音 朗读”可见全文、拼音及下载类结果。这仅用于判断内容形式，不代表搜索量或排名竞争难度。
- 未取得 dudaodejing.com 的 Search Console、百度搜索资源平台或 GA4 数据。仓库中 readtao.com 的历史数据不能直接当作本站数据。本计划不承诺搜索量、排名或流量增幅。
- 优先级按用户任务、现有内容匹配度与修改成本判断，不是搜索量评分。

## 关键词到页面的分工

| 优先级 | 关键词簇 | 搜索意图 | 目标页面 | 决策与依据 |
|---|---|---|---|---|
| P0 | 读道德经、读道德经网 | 品牌导航 / 开始阅读 | `/` | refresh：统一品牌与 WebSite，首页提供读、听、拼的入口 |
| P0 | 道德经全文、道德经原文及译文、道德经八十一章 | 信息 / 完整阅读 | `/zh/daodejing/` | refresh：以全文目录承接，主标题明确原文、译文与注释 |
| P0 | 道德经第一章、道可道非常道原文翻译 | 信息 / 单章理解 | `/zh/daodejing/1/` 及其余章页 | refresh：每章独立 canonical；修复全部 81 章的首页面包屑和品牌 |
| P1 | 道德经拼音版、道德经注音全文、道德经跟读 | 信息 / 辅助阅读 | `/zh/pinyin/` | refresh：保留逐字拼音与慢速播放，统一品牌和面包屑 |
| P1 | 道德经全文朗读、道德经普通话朗读 | 信息 / 听读 | `/daodejing/` | refresh：保留音频结构化数据，补面包屑与统计入口 |
| P1 | 道德经打印版、道德经 PDF 打印 | 工具 / 打印 | `/zh/print-daodejing/` | refresh：说明浏览器打印与另存 PDF，修复首页入口；不冒充直接下载文件 |
| P1 | 道德经版本对照、王弼本帛书对照 | 信息 / 对读 | `/zh/compare/` | refresh：保留查询参数到主工具页的 canonical，单章内容仍由章页承接 |
| P2 | 道德经书籍推荐、道德经入门书单 | 选书比较 | `/zh/books/` | refresh：保留分类书单，统一网站归属与品牌 |
| P2 | 道德经怎么读、初学者怎样读道德经 | 信息 / 开始阅读 | 首页阅读指引 | refresh：先在现有首页回答，不为相同意图另造薄内容页面 |
| P2 | 道德经百问百答、道德经生活解读 | 信息 / 场景理解 | `/zh/questions/` | refresh：修复品牌和面包屑，保留问题到原章的内链 |

## 本次落实

1. 首页标题设为“读道德经｜原文译文、拼音跟读与全文朗读”，主标题与品牌一致；全文目录单独承接全文与译文需求。
2. 根首页新增唯一的 WebSite 声明；移除英文首页对旧站名的重复声明。中文页面标题与作者组织使用读道德经。
3. 修复指向旧 `/zh/` 首页的结构化面包屑和打印页返回入口；为主要中文工具页补上直接指向规范地址的面包屑。
4. 首页新增阅读步骤、版本差异与译文来源说明，直接链接第一章、拼音、版本对照、朗读和打印；不添加无依据的权威性承诺。
5. 中文默认分享图使用已有的道德经分享图；保留章节独立 URL、语言对应关系、站点地图及 HTTPS 规则。
6. 全站接入用户提供的 GTM-P7B6J4VL，抑制旧独立 GA 加载；容器内部的 GA4 标签与事件是否发布仍需线上核验。
7. SEO 审计增加网站身份、结构化页面 URL、面包屑规范地址和重复统计加载检查。

## 上线后验证与后续工作

- 部署代码后运行 `npm run check:seo:live`，检查真实 HTTP 状态、HTTPS 跳转、canonical 与 robots；用 Tag Assistant 核对容器和实际 GA4 事件。
- 在 Google Search Console 与百度搜索资源平台验证当前域名并提交相应 sitemap。未取得账号访问，本次未进行提交。
- 抽查根首页、全文目录、第一章、拼音和朗读页的 URL 检查结果。持续比较同一口径的展示、点击、CTR 与查询落地页，不把尚未发生的结果写为提升。
- 如 readtao.com 仍发布相同内容，需要单独决定两站各自的内容定位或迁移范围；本次不改动另一域名，也不把它的排名归到本站。

## 参考

- [Google：网站名称与 WebSite 结构化数据](https://developers.google.com/search/docs/appearance/site-names)
- [Google：标题链接](https://developers.google.com/search/docs/appearance/title-link)
- [Google：面包屑结构化数据](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)
- [Google：安装 Tag Manager 网络容器](https://support.google.com/tagmanager/answer/14847097?hl=en)
