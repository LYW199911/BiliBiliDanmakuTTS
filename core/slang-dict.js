/**
 * BiliDanmakuTTS - 梗词库与文本清洗模块
 * 负责将弹幕缩写、火星文、梗转化为适合 TTS 朗读的自然口语，并剔除纯符号等水弹幕。
 */

const SLANG_MAP = {
  // 常见拼音/字母缩写
  "AWSL": "啊我死了",
  "XSWL": "笑死我了",
  "YYDS": "永远的神",
  "U1S1": "有一说一",
  "DBQ": "对不起",
  "ZQSG": "真情实感",
  "KSWL": "嗑死我了",
  "BUSH": "不是",
  "BUSHI": "不是",
  "(BUSHI)": "不是",
  "（BUSHI）": "不是",
  "KDL": "嗑到了",
  "TQL": "太强了",
  "NB": "牛逼",
  "NBBB": "牛逼",
  "WOC": "卧槽",
  "WC": "卧槽",
  "DDDD": "懂得都懂",
  "BDJW": "不懂就问",
  "SRDS": "虽然但是",
  "NSDD": "你说得对",
  "SSMY": "盛世美颜",
  "GKD": "搞快点",
  "OP": "片头曲",
  "ED": "片尾曲",
  "BGM": "背景音乐",
  "CP": "配对",
  "FLAG": "立旗",
  "CG": "动画",
  
  // 数字梗与谐音（233 / 哈哈 / 草 / 问号 等刷屏类由 SPAM_FAMILIES 统一归一化）
  "666": "溜溜溜",
  "6666": "太溜了",
  "66666": "太强了",
  "999": "溜翻了",
  "886": "拜拜啦",
  "555": "呜呜呜",
  "5555": "呜呜呜",
  
  // 经典社区梗
  "生草": "生草",
  "下饭": "这也太下饭了",
  "泪目": "泪目",
  "爷青回": "爷的青春回来了",
  "爷青结": "爷的青春结束了",
  "下次一定": "下次一定",
  "双厨狂喜": "双厨狂喜",
  "前方高能": "前方高能预警",
  "高能预警": "前方高能预警",
  "弹幕护体": "全员弹幕护体",
  "完结撒花": "完结撒花",
  "不愧是你": "不愧是你",
  "要素过多": "要素过多",
  "战术后仰": "战术后仰",
  "破防了": "破防了",
  "绝了": "绝了",
  "针不戳": "真不错",
  "泰裤辣": "太酷啦",
  "基操勿六": "基本操作请坐下"
};

// 低价值/垃圾弹幕正则（纯标点、无意义刷屏、打卡）
const JUNK_PATTERNS = [
  /^[?？!！.~。，、/\\~@#$%^&*()_+\-=\[\]{}|:;"'<>,`·\s]+$/, // 纯标点符号
  /^[0-9\s]+$/, // 纯数字
  /^[a-zA-Z\s]{1,2}$/, // 1~2个无意义孤立英文字母
  /^(第一|前排|来了|打卡|签到|盖楼|第一集|第一P|第一页|第\d+个?)$/i, // 打卡水弹幕
  /^(\(\s*⌒\s*▽\s*⌒\s*\)|\(ﾟДﾟ\)|\(°∀°\)ﾉ|\(｡･ω･｡\)|_(:з」∠)_)+$/, // 颜文字
  /^(233+|666+|哈+|啊+|草+|卧槽+|牛逼+|牛批+|哈哈哈+)$/ // 超长单字复读
];

// 刷屏类弹幕：不论长短都归一到同一个词，便于调度器跨条聚合计数
const SPAM_FAMILIES = [
  [/^[?？]+$/, '问号'],
  [/^(233+|哈+)$/, '哈哈'],
  [/^(草|好草)+$/, '草']
];

// 可以安全嵌在句子里替换的中文梗；其余中文词条是整句扩写，只在整条匹配时生效
const INLINE_CJK_SLANG = ['泰裤辣', '针不戳', '爷青回', '爷青结', '基操勿六'];

// 长词在前，保证 BUSHI 不会被 BUSH 抢先匹配
const byLengthDesc = (a, b) => b.length - a.length;
const slangAlternation = (test) => Object.keys(SLANG_MAP).filter(test).sort(byLengthDesc).join('|');

// 字母缩写必须是独立单词（NBA、SPEED 不应命中 NB、ED）
const INLINE_LATIN_RE = new RegExp(
  `(^|[^A-Za-z0-9])(${slangAlternation(k => /^[A-Z][A-Z0-9]*$/.test(k))})(?![A-Za-z0-9])`, 'gi');
// 数字梗要排除真实数量（第666天、999元）
const INLINE_NUMBER_RE = new RegExp(
  `(^|[^0-9.第])(233+|${slangAlternation(k => /^[0-9]+$/.test(k))})(?![0-9.%集话期楼天年月日号元块米个次万人分秒章])`, 'g');
const INLINE_CJK_RE = new RegExp(INLINE_CJK_SLANG.filter(k => SLANG_MAP[k]).join('|') || '(?!)', 'g');

// 拆出首尾标点，使“前方高能！！”也能整条查表
const EDGE_PUNCT_RE = /^([\s?？!！.~。，、,…]*)(.*?)([\s?？!！.~。，、,…]*)$/s;

function replaceSlang(text) {
  const [, head, core, tail] = text.match(EDGE_PUNCT_RE);
  const exact = SLANG_MAP[core.toUpperCase()];
  if (exact) return head + exact + tail;

  const lookup = (slang) => SLANG_MAP[slang.toUpperCase()] || '哈哈'; // 233+ 不在表中
  const replaceWord = (match, before, slang) => {
    // 长句中的缩写歧义较大，仅处理短句
    return text.length <= slang.length + 4 ? before + lookup(slang) : match;
  };
  return text
    .replace(INLINE_LATIN_RE, replaceWord)
    .replace(INLINE_NUMBER_RE, replaceWord)
    .replace(INLINE_CJK_RE, lookup);
}

/**
 * 转换与清洗文本
 * @param {string} rawText 原始弹幕文本
 * @returns {{ cleanText: string, isJunk: boolean, normalizedText: string }}
 */
function normalizeDanmaku(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return { cleanText: '', isJunk: true, normalizedText: '' };
  }

  let text = rawText.trim();

  // 1. 刷屏类归一化，保留给后续聚合统计
  for (const [pattern, word] of SPAM_FAMILIES) {
    if (pattern.test(text)) {
      return { cleanText: word, isJunk: false, normalizedText: word };
    }
  }

  // 2. 水弹幕直接废弃；梗词表里有的词条（666、CP 等）优先于水弹幕规则
  if (!SLANG_MAP[text.toUpperCase()] && JUNK_PATTERNS.some(pattern => pattern.test(text))) {
    return { cleanText: '', isJunk: true, normalizedText: '' };
  }

  // 3. 替换梗词
  text = replaceSlang(text);

  // 4. 压缩过多的连续重叠字与感叹号/问号
  text = text.replace(/(.)\1{4,}/g, '$1$1'); // 任何字符连续超过4次，压缩为2次
  text = text.replace(/[?？]{2,}/g, '？');
  text = text.replace(/[!！]{2,}/g, '！');

  return {
    cleanText: text,
    isJunk: text.length === 0,
    normalizedText: text.toLowerCase()
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SLANG_MAP, JUNK_PATTERNS, normalizeDanmaku };
}
