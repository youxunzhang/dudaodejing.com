export const sections = ['初读入门', '名家精读', '亲子共读', '日常修习'] as const;

interface Book {
  title: string;
  credit: string;
  category: typeof sections[number];
  audience: string;
  reason: string;
  edition: string;
  price: number;
  sku: string;
  // 京东桌面商品页的公开地址标识。移动端直接用同一商品的 SKU。
  desktopId?: string;
  // 只填京粉「仅复制链接」中对应本书的商品短链。空缺时使用普通商品页。
  promotion?: `https://u.jd.com/${string}`;
}

// 价格是选书时的参考值（元），不代表实时售价。封面以京东 SKU 命名。
export const shelf: Book[] = [
  {
    title: '道德经（三全本）', credit: '中华书局 · 全本全注全译', category: '初读入门',
    audience: '第一次通读全书的读者',
    reason: '读到生字可以查注释，读完一章再对照白话译文，自己读也容易跟上。',
    edition: '中华经典名著全本全注全译丛书精装本。八十一章逐章注译，书末另附原文，适合读完一遍后回头连读。',
    price: 15, sku: '13264738', desktopId: 'WNYbyas83tXCNILZM0t3Yw',
  },
  {
    title: '老子今注今译', credit: '陈鼓应 · 商务印书馆', category: '名家精读',
    audience: '想细读字义、比较译法的人',
    reason: '把原句、注释和今译放在一起读，能看清一句话为什么会有几种讲法。',
    edition: '陈鼓应道典诠释书系，简体横排修订版。以王弼通行本为底本，卷首梳理老子的哲学思想，正文分列注释、今译与引述。',
    price: 37, sku: '12751249', desktopId: 'q4bZsudJYZO1LezPaKyHTA',
  },
  {
    title: '道德经（彩边特装书）', credit: '广陵书社 · 彩边特装本', category: '初读入门',
    audience: '想买第一本纸质书或送朋友的人',
    reason: '八十一章都有注译，能从喜欢的句子读起。书口印有彩色图案，合上书也能欣赏。',
    edition: '经典直读系列，分为《道经》《德经》上下两篇。彩边装帧，附有藏书票，可在京东核对套装与赠品详情。',
    price: 17, sku: '14619329', desktopId: 'Lpn9qAf1EAy_liL16T35aA', promotion: 'https://u.jd.com/tndnEAi',
  },
  {
    title: '老子诵读本', credit: '中华书局 · 插图版', category: '亲子共读',
    audience: '想和孩子一起朗读的家长',
    reason: '一人读一句，遇到难字就看拼音，读完还可以指着插图聊一聊。',
    edition: '中华经典诵读工程配套读本，收录《老子》全文。原文配有拼音、插图以及难字、难词、难句的简注。',
    price: 13, sku: '15285192', desktopId: 'AJ2H8__2gWcj6A9U5pWyxw',
  },
  {
    title: '道德经（口袋本）', credit: '商务印书馆国际有限公司', category: '日常修习',
    audience: '通勤、出门时想随手翻读的人',
    reason: '小开本方便随身带。等车时翻一章，合上书，试着默背刚才喜欢的那句。',
    edition: '便携口袋本。适合日常翻阅和温习，购买前可在京东查看实拍内页，确认开本与字号是否合适。',
    price: 5, sku: '10113420036108', promotion: 'https://u.jd.com/tydVqfg',
  },
  {
    title: '老子他说', credit: '南怀瑾 · 复旦大学出版社', category: '初读入门',
    audience: '爱听故事、喜欢历史的读者',
    reason: '从汉文帝等历史人物的故事里认识老子。读到感兴趣的地方，再翻回经文。',
    edition: '南怀瑾的讲述式解读，将历史掌故和日常体会穿插在经文讲解中。适合作为原文旁边的一本导读。',
    price: 35, sku: '12625550', desktopId: '_8uw3zqgBZN2hSSt6krfMA',
  },
  {
    title: '老子道德经注', credit: '王弼 注 · 中华书局', category: '名家精读',
    audience: '有文言基础、想读古注的人',
    reason: '先试着解释一句原文，再读王弼的注文，看看他从哪个字开始讲。',
    edition: '中华国学文库精装本，简体横排，带标点。收录王弼注和校释说明，阅读时可搭配一本现代译注。',
    price: 25, sku: '14253648', desktopId: 'U_ZsBbMgofceHlAa24NhBg',
  },
  {
    title: '一看就入迷的漫画道德经', credit: '中国经济出版社 · 漫画版', category: '亲子共读',
    audience: '喜欢看漫画、听故事的孩子',
    reason: '看完一组四格漫画，问问孩子会怎么做，再把故事里的那句经文找出来。',
    edition: '选取八十一句经文，穿插四格漫画和古风插图，辅以注音、注释和译文。适合从单句和小故事开始共读。',
    price: 11, sku: '14733222', desktopId: 'gvqY0ZdkCpL-3ae37FUe0w',
  },
  {
    title: '注音全译老子', credit: '新华出版社 · 注音全译本', category: '日常修习',
    audience: '每天跟读、读后想查古注的人',
    reason: '朗读时靠拼音确认字音，读完再翻王弼与苏辙的注解，一本书能用上好几遍。',
    edition: '正文含原文、拼音、注释与译文。另附王弼《老子道德经注》和苏辙《老子解》，可供延伸阅读。',
    price: 34, sku: '13335985', desktopId: 'vasdiJEXdOZf-86DpDk3-w',
  },
  {
    title: '道德经（帛书版）', credit: '秦复观 · 三秦出版社', category: '名家精读',
    audience: '读过通行本、想对照古本的人',
    reason: '同一句话，帛书里多了哪个字？跟着逐句解析，试着读出异文里的不同意思。',
    edition: '果麦出品，全本全译全析版。以帛书为底本，收录传世版本的异文对照，配有大字原文、随文翻译和生僻字注音。',
    price: 56, sku: '14623148', desktopId: 'ESok4YP3HJ9ym_BaaD5mXg',
  },
  {
    title: '道德经（幼儿大字本）', credit: '谦德书院 · 团结出版社', category: '亲子共读',
    audience: '刚开始认字、练习指读的孩子',
    reason: '大字方便小手跟着点。家长读一小段，孩子找到认识的字，一起念出来。',
    edition: '幼儿大字中华经典诵读教材，简体横排，特大字号，全本注音。以诵读为主，适合家长陪读。',
    price: 13, sku: '13128282', desktopId: 'yH8iDH4u9x48CI9BO9FtZA',
  },
  {
    title: '静心手抄·道德经', credit: '华夏万卷 · 硬笔楷书字帖', category: '日常修习',
    audience: '想边练字边记经文的人',
    reason: '挑一句喜欢的话，照着范字慢慢写。写完一行，再把这句话完整念一遍。',
    edition: '华夏万卷「静心解压手抄」系列《道德经》楷书字帖。内页以硬笔描红和临写练习为主。',
    price: 7, sku: '14354403',
  },
];

export function purchaseUrl(book: Book) {
  if (book.promotion) return book.promotion;
  return book.desktopId
    ? `https://item.jd.com/product/${book.desktopId}.html`
    : `https://item.m.jd.com/product/${book.sku}.html`;
}
