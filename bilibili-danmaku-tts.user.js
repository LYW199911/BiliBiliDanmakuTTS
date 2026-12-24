// ==UserScript==
// @name         BiliDanmakuTTS - B站息屏听弹幕助手 (单文件免安装版)
// @namespace    https://github.com/lin/bili-danmaku-tts
// @version      1.0.4
// @description  专为闭眼听视频、通勤听弹幕打造！智能过滤水弹幕、高频梗折叠、自动音频压限（Ducking）与真人级语音播报。
// @author       Yuwei Lin
// @match        https://www.bilibili.com/video/*
// @match        https://www.bilibili.com/list/*
// @match        https://www.bilibili.com/bangumi/play/*
// @match        https://www.bilibili.com/*/video/*
// @match        https://www.bilibili.com/*/list/*
// @match        https://www.bilibili.com/*/bangumi/play/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// 本文件由 scripts/build-userscript.js 自动生成，请勿直接修改；请改 core/、ui/、content.js 后重新生成。

(function () {
'use strict';

const BILI_TTS_VERSION = '1.0.4';

const styleEl = document.createElement('style');
styleEl.textContent = `/* BiliDanmakuTTS - 悬浮控制面板样式 (Glassmorphism & Bilibili Aesthetic) */

#bili-tts-container {
  position: fixed;
  z-index: 9999999;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  user-select: none;
  font-size: 13px;
  color: #18191c;
  touch-action: none;
}

#bili-tts-container.snapping {
  transition: left 0.28s cubic-bezier(0.16, 1, 0.3, 1),
              right 0.28s cubic-bezier(0.16, 1, 0.3, 1),
              top 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

#bili-tts-container.dragging .bili-tts-pill {
  cursor: grabbing !important;
  transform: scale(1.05);
  box-shadow: 0 16px 36px rgba(251, 114, 153, 0.38);
}

/* 最小化胶囊状态 */
.bili-tts-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(251, 114, 153, 0.35);
  border-radius: 30px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(251, 114, 153, 0.15);
  cursor: grab;
  white-space: nowrap;
  transition: opacity 0.35s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease;
}

/* 拖拽把手图标 */
.bili-tts-pill-drag-handle {
  font-size: 10px;
  color: #C0C4CC;
  letter-spacing: -1px;
  margin-right: -2px;
  cursor: grab;
}

.bili-tts-pill:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.18), 0 4px 10px rgba(251, 114, 153, 0.25);
  border-color: #FB7299;
}

/* 闲置半收起状态：靠边微缩半透明，不挡选集与页面内容 */
.bili-tts-pill.idle {
  opacity: 0.52;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

#bili-tts-container[data-dock="right"] .bili-tts-pill.idle {
  transform: translateX(18px);
}

#bili-tts-container[data-dock="left"] .bili-tts-pill.idle {
  transform: translateX(-18px);
}

.bili-tts-pill:hover,
#bili-tts-container:hover .bili-tts-pill {
  opacity: 1 !important;
  transform: translateX(0) translateY(-2px) !important;
}

.bili-tts-pill.active {
  background: linear-gradient(135deg, #FFF0F5 0%, #FFFFFF 100%);
  border-color: #FB7299;
}

.bili-tts-pill-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #FB7299;
  color: white;
  font-size: 11px;
}

.bili-tts-pill.disabled {
  background: #F1F2F3;
  border-color: #D0D3D6;
}

.bili-tts-pill.disabled .bili-tts-pill-icon {
  background: #9499A0;
}

.bili-tts-pill-text {
  font-weight: 600;
  color: #18191C;
  font-size: 13px;
}

.bili-tts-pill-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  background: #E3F5FC;
  color: #00A1D6;
  font-weight: 500;
}

/* 正在发音时的动态波形指示点 */
.bili-tts-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10B981;
  box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
  animation: biliTtsPulse 1.6s infinite;
}

@keyframes biliTtsPulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
  70% { transform: scale(1.1); box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
}

/* 展开的控制面板 */
.bili-tts-card {
  position: absolute;
  width: 324px;
  max-height: calc(100vh - 80px);
  background: rgba(255, 255, 255, 0.97);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(227, 229, 231, 0.85);
  border-radius: 16px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.18);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  box-sizing: border-box;
  z-index: 10;
}

/* 垂直方向定位：默认向上展开，顶部附近向下展开 */
#bili-tts-container[data-v-align="up"] .bili-tts-card,
#bili-tts-container:not([data-v-align]) .bili-tts-card {
  bottom: 52px;
  top: auto;
}

#bili-tts-container[data-v-align="down"] .bili-tts-card {
  top: 52px;
  bottom: auto;
}

/* 水平方向定位：靠右吸附时向左弹出，靠左吸附时向右弹出 */
#bili-tts-container[data-dock="right"] .bili-tts-card {
  right: 0;
  left: auto;
  transform-origin: bottom right;
}

#bili-tts-container[data-dock="right"][data-v-align="down"] .bili-tts-card {
  transform-origin: top right;
}

#bili-tts-container[data-dock="left"] .bili-tts-card {
  left: 0;
  right: auto;
  transform-origin: bottom left;
}

#bili-tts-container[data-dock="left"][data-v-align="down"] .bili-tts-card {
  transform-origin: top left;
}

.bili-tts-card.hidden {
  opacity: 0;
  transform: scale(0.92) translateY(10px);
  pointer-events: none;
}

/* 头部 */
.bili-tts-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #F1F2F3;
  padding-bottom: 8px;
  flex-shrink: 0;
}

.bili-tts-card-title {
  font-size: 14px;
  font-weight: 700;
  color: #18191C;
  display: flex;
  align-items: center;
  gap: 6px;
}

.bili-tts-version-badge {
  font-size: 10px;
  font-weight: 600;
  color: #FB7299;
  background: #FFF0F5;
  padding: 1px 6px;
  border-radius: 10px;
  border: 1px solid rgba(251, 114, 153, 0.35);
}

.bili-tts-close-btn {
  background: none;
  border: none;
  color: #9499A0;
  font-size: 16px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}

.bili-tts-close-btn:hover {
  background: #F1F2F3;
  color: #18191C;
}

/* 二级导航标签页 */
.bili-tts-tabs {
  display: flex;
  gap: 4px;
  background: #F1F2F3;
  padding: 3px;
  border-radius: 8px;
  flex-shrink: 0;
}

.bili-tts-tab-btn {
  flex: 1;
  padding: 5px 0;
  font-size: 11px;
  font-weight: 600;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #61666D;
  cursor: pointer;
  transition: all 0.2s;
}

.bili-tts-tab-btn:hover {
  color: #18191C;
}

.bili-tts-tab-btn.active {
  background: #FFFFFF;
  color: #FB7299;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

/* 内容滚动区 */
.bili-tts-card-body {
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 2px;
  display: flex;
  flex-direction: column;
}

.bili-tts-card-body::-webkit-scrollbar {
  width: 4px;
}

.bili-tts-card-body::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.12);
  border-radius: 4px;
}

.bili-tts-card-body::-webkit-scrollbar-thumb:hover {
  background: #FB7299;
}

.bili-tts-tab-content {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* 底部操作固定栏 */
.bili-tts-card-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid #F1F2F3;
  padding-top: 8px;
  flex-shrink: 0;
}

.bili-tts-btn-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

/* 控制行 */
.bili-tts-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.bili-tts-label-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bili-tts-label {
  font-size: 12px;
  font-weight: 500;
  color: #61666D;
}

.bili-tts-sub-label {
  font-size: 10px;
  color: #9499A0;
  line-height: 1.2;
}

.bili-tts-pill-badge.muted {
  background: #F1F2F3;
  color: #9499A0;
}

.bili-tts-pill-badge.active-bg {
  background: #ECFDF5;
  color: #10B981;
}

/* 开关 Toggle */
.bili-tts-switch {
  position: relative;
  display: inline-block;
  width: 40px;
  height: 22px;
}

.bili-tts-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.bili-tts-slider {
  position: absolute;
  cursor: pointer;
  top: 0; left: 0; right: 0; bottom: 0;
  background-color: #E3E5E7;
  transition: .3s;
  border-radius: 22px;
}

.bili-tts-slider:before {
  position: absolute;
  content: "";
  height: 16px;
  width: 16px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .3s;
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}

input:checked + .bili-tts-slider {
  background-color: #FB7299;
}

input:checked + .bili-tts-slider:before {
  transform: translateX(18px);
}

/* 滑块 Range */
.bili-tts-range-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.bili-tts-range-header {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #61666D;
}

.bili-tts-range-input {
  width: 100%;
  accent-color: #FB7299;
  height: 4px;
  cursor: pointer;
}

/* 下拉菜单 */
.bili-tts-select {
  width: 100%;
  padding: 6px 10px;
  border: 1px solid #E3E5E7;
  border-radius: 8px;
  font-size: 12px;
  background: white;
  color: #18191C;
  outline: none;
}

.bili-tts-select:focus {
  border-color: #FB7299;
}

/* 统计卡片条 */
.bili-tts-stats-bar {
  display: flex;
  justify-content: space-around;
  background: #F6F7F8;
  border-radius: 8px;
  padding: 8px 4px;
  font-size: 11px;
  text-align: center;
}

.bili-tts-stat-num {
  font-weight: 700;
  color: #00A1D6;
  font-size: 13px;
}

.bili-tts-stat-lbl {
  color: #9499A0;
}

/* 操作按钮 */
.bili-tts-btn {
  width: 100%;
  padding: 8px;
  border-radius: 8px;
  border: none;
  background: #FB7299;
  color: white;
  font-weight: 600;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.bili-tts-btn:hover {
  background: #E0567E;
}

.bili-tts-btn-pip {
  background: #00A1D6 !important;
}

.bili-tts-btn-pip:hover {
  background: #008CB9 !important;
}

/* 胶囊内置小窗按钮 */
.bili-tts-pip-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px 6px;
  border-radius: 12px;
  background: #E3F5FC;
  color: #00A1D6;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s;
  margin-left: 2px;
}

.bili-tts-pip-btn:hover {
  background: #00A1D6;
  color: white;
  transform: scale(1.08);
}

/* 实时朗读浮层字幕 (Live Speech Toast) */
#bili-tts-toast {
  position: fixed;
  top: 80px;
  left: 50%;
  transform: translateX(-50%) translateY(-20px);
  background: rgba(15, 23, 42, 0.88);
  backdrop-filter: blur(8px);
  color: #FFFFFF;
  padding: 8px 18px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.3);
  border: 1px solid rgba(255,255,255,0.15);
  opacity: 0;
  pointer-events: none;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  z-index: 99999999;
}

#bili-tts-toast.visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.bili-tts-toast-icon {
  color: #38BDF8;
}

/* 音量控制辅助提示与重置按钮 */
.bili-tts-vol-hint {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
  color: #9499A0;
  margin-top: 1px;
}

.bili-tts-link-btn {
  background: none;
  border: none;
  color: #00A1D6;
  font-size: 10px;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
  transition: color 0.2s;
}

.bili-tts-link-btn:hover {
  color: #FB7299;
}`;
document.head.appendChild(styleEl);

// ===== core/slang-dict.js =====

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


// ===== core/scheduler.js =====

/**
 * BiliDanmakuTTS - 弹幕清洗、聚合与自适应调度器
 * 核心职责：将一秒数十条的密集弹幕，降维压缩为适合人类听觉的高信息密度语音流。
 */

class DanmakuScheduler {
  constructor(options = {}) {
    this.options = Object.assign({
      dropThresholdSeconds: 2.0, // 弹幕过期丢弃阈值（秒）
      windowSpanSeconds: 1.2,    // 批处理合并时间窗（秒）
      minPriorityToSpeak: 15,    // 最低朗读权重阈值（过滤过水弹幕）
      baseSpeechRate: 1.1,       // 默认朗读基础语速
      highDensitySpeechRate: 1.35// 密集期自适应提速
    }, options);

    this.danmakuList = [];       // 已解析的全量弹幕队列（按时间升序）
    this.currentIndex = 0;       // 游标位置
    this.pendingQueue = [];      // 待朗读语音队列
    this.spokenCount = 0;        // 累计朗读数
    this.filteredCount = 0;      // 累计过滤数
    this.lastSpokenTime = -1;
  }

  /**
   * 重置或重新载入弹幕池（切换分P或新视频时调用）
   * @param {Array<{ id: string, time: number, text: string }>} list
   */
  publicLoad(list) {
    this.danmakuList = list.slice().sort((a, b) => a.time - b.time);
    this.currentIndex = 0;
    this.pendingQueue = [];
    this.spokenCount = 0;
    this.filteredCount = 0;
    this.lastSpokenTime = -1;
    console.log(`[DanmakuScheduler] 已加载 ${this.danmakuList.length} 条弹幕`);
  }

  /**
   * 实时追加单条弹幕（来自 DOM 监听），不破坏已有队列与游标
   * @param {{ id: string, time: number, text: string }} dm 
   */
  addRealtimeDanmaku(dm) {
    if (!dm || !dm.text) return;
    const trimmed = dm.text.trim();
    if (!trimmed) return;

    // 避免近期重复弹幕（列表有序，只需检查前后 0.6 秒）
    for (let i = this.lowerBound(dm.time - 0.6); i < this.danmakuList.length; i++) {
      const item = this.danmakuList[i];
      if (item.time > dm.time + 0.6) break;
      if (item.text === trimmed) return;
    }

    // 按时间有序插入，保证游标与二分查找始终有效
    const realtimeItem = { id: dm.id, time: dm.time, text: trimmed };
    const insertAt = this.lowerBound(dm.time);
    this.danmakuList.splice(insertAt, 0, realtimeItem);

    // 插在游标之后：留给 tick 正常读取；否则由这里直接入队并让游标越过它，避免读两遍
    if (insertAt > this.currentIndex) return;
    this.currentIndex++;
    this.enqueue(this.processBatch([realtimeItem]), dm.time);
  }

  /**
   * 二分查找首个 time >= 指定秒数的弹幕下标（不存在则返回列表长度）
   */
  lowerBound(time) {
    let low = 0;
    let high = this.danmakuList.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.danmakuList[mid].time >= time) {
        high = mid;
      } else {
        low = mid + 1;
      }
    }
    return low;
  }

  /**
   * 将打分后的弹幕并入待读队列：时效优先、高能优先，最多保留 2 条
   */
  enqueue(items, currentTime) {
    // 阈值为 0 即“全部朗读”，此时长句惩罚只影响排序，不应导致被过滤
    const threshold = this.options.minPriorityToSpeak;
    const validItems = items.filter(item => threshold <= 0 || item.priority >= threshold);
    this.filteredCount += items.length - validItems.length;
    // 没有新的有效弹幕时，保留此前仍在时效期内的待读项
    if (validItems.length === 0) return;

    // 【时效优先与队列覆盖】有新弹幕到达时，淘汰落后当前时间 0.8s 以上的陈旧待读项
    const kept = this.pendingQueue.filter(item => (currentTime - item.targetTime) <= 0.8);
    this.filteredCount += this.pendingQueue.length - kept.length;

    // 按优先级降序排序（高能优先），并限制队列长度，杜绝多句连读造成的严重时延
    this.pendingQueue = kept.concat(validItems).sort((a, b) => b.priority - a.priority);
    this.filteredCount += this.pendingQueue.splice(2).length;
  }

  /**
   * 视频播放进度跳转（Seek）时快速重置游标
   * @param {number} currentVideoTimeSeconds 
   */
  onSeek(currentVideoTimeSeconds) {
    this.pendingQueue = [];
    this.currentIndex = this.lowerBound(currentVideoTimeSeconds - 0.2);
  }

  /**
   * 核心时钟脉冲：由播放器的 requestAnimationFrame 或定时器高频调用（如 100ms）
   * @param {number} currentTime 视频当前播放秒数
   * @param {boolean} isSpeaking 当前 TTS 是否正在发音
   * @returns {Object|null} 需立即朗读的语音任务，若无则返回 null
   */
  tick(currentTime, isSpeaking) {
    // 1. 过滤丢弃过期积压任务（超过当前播放时间 dropThresholdSeconds）
    this.pendingQueue = this.pendingQueue.filter(item => {
      const isExpired = (currentTime - item.targetTime) > this.options.dropThresholdSeconds;
      if (isExpired) {
        this.filteredCount++;
      }
      return !isExpired;
    });

    // 2. 将当前播放进度范围内的弹幕拉入批处理
    // 范围：[currentTime - 0.3, currentTime + windowSpanSeconds]
    const windowEnd = currentTime + this.options.windowSpanSeconds;
    const batch = [];

    while (this.currentIndex < this.danmakuList.length) {
      const d = this.danmakuList[this.currentIndex];
      if (d.time > windowEnd) {
        break; // 超出当前窗口，留在下周期
      }
      if (d.time >= currentTime - 0.3) {
        batch.push(d);
      } else {
        // 落后太多的历史弹幕，直接跳过并计入过滤
        this.filteredCount++;
      }
      this.currentIndex++;
    }

    // 3. 对批次内的弹幕做清洗、聚合折叠与优先级打分
    if (batch.length > 0) {
      this.enqueue(this.processBatch(batch), currentTime);
    }

    // 4. 若 TTS 空闲且队列中有任务，出队最高优先级项返回
    if (!isSpeaking && this.pendingQueue.length > 0) {
      const nextItem = this.pendingQueue.shift();
      if (this.pendingQueue.length >= 1) {
        // 密集时提速；用户自己设定的语速更快时不得反而变慢
        nextItem.rate = Math.max(nextItem.rate, this.options.highDensitySpeechRate);
      }
      this.spokenCount++;
      this.lastSpokenTime = currentTime;
      return nextItem;
    }

    return null;
  }

  /**
   * 清空待读队列（视频暂停或跳转时调用）
   */
  clearQueue() {
    this.pendingQueue = [];
  }

  /**
   * 批次处理：去重、折叠、梗翻译、打分
   */
  processBatch(batch) {
    const textGroupMap = new Map();

    for (const d of batch) {
      const { cleanText, isJunk, normalizedText } = normalizeDanmaku(d.text);
      if (isJunk || !cleanText) {
        this.filteredCount++;
        continue;
      }

      if (!textGroupMap.has(normalizedText)) {
        textGroupMap.set(normalizedText, {
          rawList: [d],
          cleanText: cleanText,
          count: 1
        });
      } else {
        const grp = textGroupMap.get(normalizedText);
        grp.rawList.push(d);
        grp.count++;
      }
    }

    const result = [];

    textGroupMap.forEach((grp, norm) => {
      let speechText = grp.cleanText;
      let priority = 10;

      // 聚合折叠与趣味化文案
      if (grp.count >= 6) {
        if (norm === '问号') {
          speechText = '全屏问号刷屏';
        } else if (norm === '哈哈') {
          speechText = '弹幕全都在哈哈';
        } else if (norm === '草') {
          speechText = '一片生草';
        } else {
          speechText = `大量弹幕都在发：${speechText}`;
        }
        priority += 40; // 极高频突发，说明是全视频高潮/笑点
      } else if (grp.count >= 2) {
        speechText = `${speechText}，乘${grp.count}`;
        priority += (grp.count * 8);
      }

      // 高能关键词加权
      if (speechText.includes('高能') || speechText.includes('泪目') || speechText.includes('双厨') || speechText.includes('神作')) {
        priority += 25;
      }

      // 长度惩罚/奖励：5~16字最适合听，太长很难听清
      if (speechText.length >= 4 && speechText.length <= 16) {
        priority += 8;
      } else if (speechText.length > 25) {
        priority -= 15;
      }

      result.push({
        id: grp.rawList[0].id || Math.random().toString(36).substring(2),
        textToSpeak: speechText,
        priority: priority,
        targetTime: grp.rawList[0].time,
        rate: this.options.baseSpeechRate
      });
    });

    return result;
  }

  getStats() {
    return {
      total: this.danmakuList.length,
      spoken: this.spokenCount,
      filtered: this.filteredCount,
      pending: this.pendingQueue.length
    };
  }
}


// ===== core/tts-engine.js =====

/**
 * BiliDanmakuTTS - 语音合成引擎与视频侧链压限（Audio Ducking）
 * 核心职责：封装 Web Speech API，并在朗读时实现平滑的“原声衰减，读毕恢复”音频混音效果。
 */

// 压音期间，与引擎写入值相差超过此幅度才视为用户手动调节（容忍播放器自身的取整）
const VOLUME_TOLERANCE = 0.02;
const SPEECH_START_TIMEOUT_MS = 5000;
const STEP_INPUT_WINDOW_MS = 300; // 按键/滚轮后多久内的音量变化视为相对调节

class TTSEngine {
  constructor(options = {}) {
    this.options = Object.assign({
      duckingEnabled: true,
      duckingFactor: 0.35,       // 朗读时原视频音量衰减至基准的 35%
      duckingFadeInMs: 120,      // 衰减淡入时间
      duckingFadeOutMs: 220,     // 恢复淡出时间
      pitch: 1.0,
      baseRate: 1.15,
      voiceName: '',
      volume: null,              // 朗读音量 (0.0~1.0)，若为 null 或开启 autoFollowVideoVolume 则默认跟随原视频音量
      autoFollowVideoVolume: true // 是否默认跟随 B 站播放器音量
    }, options);

    this.isSpeaking = false;         // 从提交发音请求起即为 true，而非等到真正出声
    this.currentUtterance = null;
    this._finishCurrent = null;      // 结束当前朗读并清理其定时器
    this.videoElement = null;
    this.originalVideoVolume = 1.0;  // 用户设定的真实音量，绝不从压音/淡入淡出的中间值读取
    this.isDucked = false;           // 从开始压低到完全恢复期间为 true
    this._lastWrittenVolume = null;  // 引擎最近一次写入的音量，用于区分用户操作
    this.duckingTimer = null;
    this.availableVoices = [];
    this.onVoicesChange = null;      // 音色列表加载或变化时的回调（浏览器通常异步加载音色）
    this.onSpeechStart = null;
    this.onSpeechEnd = null;
    this.onVideoVolumeChange = null; // 当 B 站播放器音量变化时的回调通知
    this._onVideoVolChangeHandler = null;

    // 记录方向键/滚轮操作时间，用于识别相对调节
    this._lastStepInputAt = 0;
    if (typeof window !== 'undefined' && window.addEventListener) {
      const markStepInput = () => { this._lastStepInputAt = Date.now(); };
      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') markStepInput();
      }, true);
      window.addEventListener('wheel', markStepInput, { capture: true, passive: true });
    }

    this.initVoices();
  }

  /**
   * 获取当前生效的朗读音量 (0.0 ~ 1.0)
   * 默认自动跟随视频播放器音量（如 B 站调至 20%，朗读即为 20%），除非用户手动设定独立音量
   */
  getEffectiveVolume() {
    if (this.options.autoFollowVideoVolume || this.options.volume === null || typeof this.options.volume === 'undefined') {
      if (this.videoElement) {
        // 使用非 ducking 状态下的原音量
        return Math.max(0.0, Math.min(1.0, this.originalVideoVolume));
      }
      return 0.5;
    }
    return Math.max(0.0, Math.min(1.0, this.options.volume));
  }

  initVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const updateVoices = () => {
        const all = window.speechSynthesis.getVoices() || [];
        // 严格仅保留中文音色（简体、繁体、普通话、国语或包含常见中文音色名）
        const chineseVoices = all.filter(v => {
          const lang = (v.lang || '').toLowerCase();
          const name = (v.name || '').toLowerCase();
          return lang.includes('zh') || lang.includes('cmn') || lang.includes('cn') ||
                 name.includes('chinese') || name.includes('huihui') || name.includes('yaoyao') ||
                 name.includes('kangkang') || name.includes('xiaoxiao') || name.includes('yunxi') ||
                 (name.includes('natural') && (lang.includes('zh') || name.includes('chinese')));
        });
        this.availableVoices = chineseVoices;
        if (typeof this.onVoicesChange === 'function') {
          this.onVoicesChange(chineseVoices);
        }
      };
      updateVoices();
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }

  setVideoElement(videoEl) {
    if (this.videoElement === videoEl) return;

    if (this.videoElement) {
      this.videoElement.removeEventListener('volumechange', this._onVideoVolChangeHandler, true);
      this._stopFade();
      if (this.isDucked) {
        this.videoElement.volume = this.originalVideoVolume;
        this.isDucked = false;
      }
    }

    this.videoElement = videoEl;
    if (videoEl) {
      this.originalVideoVolume = videoEl.volume;

      // 监听用户在 B 站播放器上的音量调节。压音自身引起的变化则在捕获阶段拦下：
      // 否则播放器会把压低后的音量存为用户偏好，刷新或打开下个视频时就从低音量开始
      this._onVideoVolChangeHandler = (event) => {
        if (this._isOwnVolume()) {
          event.stopImmediatePropagation();
        } else {
          this._syncUserVolume();
        }
      };
      videoEl.addEventListener('volumechange', this._onVideoVolChangeHandler, true);
    }
  }

  /**
   * 若当前音量是用户调出来的，则采纳为新的原音量。
   * 压音期间用户的调节同样生效：拖动滑块以所选音量为准，方向键/滚轮则在原音量上加减。
   * @returns {boolean} 压音期间是否检测到用户调节
   */
  _syncUserVolume() {
    if (this._isOwnVolume()) return false;

    const changedWhileDucked = this.isDucked;
    let current = this.videoElement.volume;
    if (changedWhileDucked && Date.now() - this._lastStepInputAt < STEP_INPUT_WINDOW_MS) {
      // 方向键/滚轮是在压低后的音量上加减，换算回原音量并写回，让播放器记录正确的值
      const stepped = this.originalVideoVolume + (current - this._lastWrittenVolume);
      current = Math.round(Math.min(1, Math.max(0, stepped)) * 100) / 100;
      this.videoElement.volume = current;
    }
    this._stopFade();
    this.isDucked = false;
    this.originalVideoVolume = current;
    if (typeof this.onVideoVolumeChange === 'function') {
      this.onVideoVolumeChange(current);
    }
    return changedWhileDucked;
  }

  /** 当前音量是否为压音/淡入淡出写入的值（而非用户调节） */
  _isOwnVolume() {
    return this.isDucked &&
      Math.abs(this.videoElement.volume - this._lastWrittenVolume) <= VOLUME_TOLERANCE;
  }

  _stopFade() {
    clearInterval(this.duckingTimer);
    this.duckingTimer = null;
  }

  /**
   * 朗读一条处理好的语音项
   * @param {Object} speechItem { textToSpeak: string, rate?: number }
   * @returns {Promise<void>}
   */
  speak(speechItem) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        console.warn('[TTSEngine] 浏览器不支持 speechSynthesis');
        resolve();
        return;
      }

      const text = speechItem.textToSpeak;
      if (!text) {
        resolve();
        return;
      }

      // 如果浏览器处于暂停状态，先唤醒恢复
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      // 仅在已有朗读任务时才取消，避免 Chromium 连环 cancel 导致的静音 Bug
      if (this._finishCurrent) {
        this._finishCurrent();
        window.speechSynthesis.cancel();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      this.currentUtterance = utterance; // 强引用防止垃圾回收导致的中断 Bug
      this.isSpeaking = true; // 立即占用：云端音色出声前有延迟，期间不能再提交新的朗读

      // 强制设置语言为中文 zh-CN，防止非中文系统下默认使用英文/日语音色报错或静音
      utterance.lang = 'zh-CN';
      utterance.rate = speechItem.rate || this.options.baseRate;
      utterance.pitch = this.options.pitch;

      // 动态更新与优选音色
      if (this.availableVoices.length === 0) {
        this.initVoices();
      }

      // 优选中文音色，坚决不降级赋值非中文音色（如日文 Haruka），避免日文语音引擎遇到中文静音或报错
      let selectedVoice = null;
      if (this.options.voiceName) {
        selectedVoice = this.availableVoices.find(v => v.name === this.options.voiceName);
      }
      if (!selectedVoice && this.availableVoices.length > 0) {
        // 优先自然网络音色 (Xiaoxiao/Yunxi)，其次本地微软慧慧 (Huihui) 等
        selectedVoice = this.availableVoices.find(v => 
          v.name.includes('Xiaoxiao') || v.name.includes('Yunxi') || v.name.includes('Natural') || v.name.includes('自然')
        ) || this.availableVoices.find(v =>
          v.name.includes('Huihui') || v.name.includes('Yaoyao') || v.name.includes('Kangkang')
        ) || this.availableVoices[0];
      }

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      // 注：若系统中暂时未枚举出中文 Voice 对象，绝不强行指定外语 Voice，
      // 保持 utterance.voice 为空配合 utterance.lang = 'zh-CN'，Edge/Chrome 会自动调用内置的中文云端合成！

      // 设置朗读音量（默认跟随原视频音量，也可由用户独立调节）
      const effectiveVol = this.getEffectiveVolume();
      utterance.volume = effectiveVol;

      console.log(`[TTSEngine] 触发发音: "${text}", 音量: ${(effectiveVol * 100).toFixed(0)}% (${this.options.autoFollowVideoVolume ? '跟随视频' : '独立调节'}), 音色: ${utterance.voice?.name || '系统智能匹配(zh-CN)'}, 语言: ${utterance.lang}`);

      // 定期唤醒 Chromium Web Speech API 防止后台标签页在朗读中途被浏览器假死挂起
      let keepAliveTimer = setInterval(() => {
        if (window.speechSynthesis && window.speechSynthesis.speaking) {
          window.speechSynthesis.resume();
        } else {
          clearInterval(keepAliveTimer);
        }
      }, 2500);

      let watchdogTimer = null;

      // 结束本条朗读：恢复原视频音量。每条只执行一次，迟到的事件不会影响后续朗读
      const finish = () => {
        if (this.currentUtterance !== utterance) return;
        clearInterval(keepAliveTimer);
        clearTimeout(watchdogTimer);
        this.isSpeaking = false;
        this.currentUtterance = null;
        this._finishCurrent = null;
        this.applyDucking(false);
        if (typeof this.onSpeechEnd === 'function') {
          this.onSpeechEnd();
        }
        resolve();
      };
      this._finishCurrent = finish;

      // 浏览器防假死看门狗：超时仍未出声或未结束则强制复位，并取消残留发音以免堆积
      const armWatchdog = (timeoutMs) => {
        clearTimeout(watchdogTimer);
        watchdogTimer = setTimeout(() => {
          console.warn('[TTSEngine] 触发看门狗强制复位');
          finish();
          window.speechSynthesis.cancel();
        }, timeoutMs);
      };
      armWatchdog(SPEECH_START_TIMEOUT_MS);

      // 朗读开始事件：触发原视频音频 Ducking 衰减
      utterance.onstart = () => {
        if (this.currentUtterance !== utterance) return;
        // 按字数估算上限，避免长弹幕被误判为假死
        armWatchdog(Math.max(7000, 3000 + (text.length * 400) / utterance.rate));
        this.applyDucking(true);
        if (typeof this.onSpeechStart === 'function') {
          this.onSpeechStart(text);
        }
      };

      utterance.onend = finish;

      utterance.onerror = (err) => {
        if (this.currentUtterance !== utterance) return; // 主动取消产生的 interrupted 事件
        console.warn('[TTSEngine] 朗读发生异常:', err.error || err);
        finish();
      };

      window.speechSynthesis.speak(utterance);

      // Chromium 在某些后台状态下需要额外 resume
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    });
  }

  /**
   * 平滑淡入/淡出侧链压限
   * @param {boolean} duckIn true: 压低视频音量, false: 恢复原音量
   */
  applyDucking(duckIn) {
    const video = this.videoElement;
    if (!video) return;

    if (duckIn) {
      if (!this.options.duckingEnabled) return;
      this._syncUserVolume(); // 采纳尚未派发 volumechange 事件的用户调节
    } else if (!this.isDucked || this._syncUserVolume()) {
      // 未压音，或用户在压音期间已自行设定音量：无需恢复
      return;
    }

    const original = this.originalVideoVolume;
    // 下限 0.05 用于避免完全听不见原声，但不得高于用户自己设定的音量（如静音）
    const targetVol = duckIn
      ? Math.min(original, Math.max(0.05, original * this.options.duckingFactor))
      : original;

    this._stopFade();
    const startVol = video.volume;
    this.isDucked = true;
    this._lastWrittenVolume = startVol;

    const duration = duckIn ? this.options.duckingFadeInMs : this.options.duckingFadeOutMs;
    const steps = 12;
    let stepCount = 0;

    this.duckingTimer = setInterval(() => {
      if (this._syncUserVolume()) return;

      stepCount++;
      const nextVol = stepCount >= steps
        ? targetVol
        : startVol + ((targetVol - startVol) * stepCount) / steps;
      this._lastWrittenVolume = Math.min(1.0, Math.max(0, nextVol));
      video.volume = this._lastWrittenVolume;

      if (stepCount >= steps) {
        this._stopFade();
        if (!duckIn) this.isDucked = false;
      }
    }, duration / steps);
  }

  /**
   * 更新压音设置，并立即作用于正在进行的朗读
   */
  setDucking(enabled, factor) {
    this.options.duckingEnabled = enabled;
    this.options.duckingFactor = factor;
    if (this.isDucked && this.isSpeaking) {
      this.applyDucking(enabled);
    }
  }

  stop() {
    if (this._finishCurrent) this._finishCurrent();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}


// ===== core/danmaku-provider.js =====

/**
 * BiliDanmakuTTS - 弹幕数据提供者 (Danmaku Provider)
 * 核心职责：自动识别当前视频（含番剧、播放列表）的 CID，通过官方 XML 接口全量抓取弹幕，
 * 同时挂载 DOM MutationObserver 作为实时备用源。
 */

class DanmakuProvider {
  constructor() {
    this.currentCid = null;
    this.cachedList = [];
    this.domObserver = null;
    this.onNewDanmakuCallback = null;
  }

  /**
   * 从当前页面 URL 提取视频标识。
   * 支持 /video/BV…、/video/av…、/list/…?bvid=…（或 ?oid=）以及番剧 /bangumi/play/ep…、ss…
   * @returns {{ bvid?: string, aid?: string, epId?: string, seasonId?: string }|null}
   */
  extractVideoId() {
    const { pathname, search } = window.location;
    const params = new URLSearchParams(search);

    const bvid = pathname.match(/\/video\/(BV[a-zA-Z0-9]+)/i)?.[1];
    if (bvid) return { bvid };
    const aid = pathname.match(/\/video\/av(\d+)/i)?.[1];
    if (aid) return { aid };

    const bangumi = pathname.match(/\/bangumi\/play\/(ep|ss)(\d+)/i);
    if (bangumi) {
      return bangumi[1].toLowerCase() === 'ep' ? { epId: bangumi[2] } : { seasonId: bangumi[2] };
    }

    if (params.get('bvid')) return { bvid: params.get('bvid') };
    if (params.get('oid')) return { aid: params.get('oid') };
    return null;
  }

  /**
   * 当前视频的唯一键。仅追踪参数、时间戳等无关 URL 变化时保持不变
   */
  getVideoKey() {
    const id = this.extractVideoId();
    return id ? JSON.stringify([id, this.extractPageIndex()]) : window.location.pathname;
  }

  /**
   * 获取当前分 P 的索引（如 ?p=2）
   */
  extractPageIndex() {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('p');
    return p ? parseInt(p, 10) : 1;
  }

  /**
   * 通过官方接口获取当前视频的 CID。
   * 不读取 window.cid / __INITIAL_STATE__：扩展的隔离环境访问不到，且站内跳转后可能仍是上一个视频的值
   */
  async resolveCid(signal) {
    const id = this.extractVideoId();
    if (!id) return null;

    try {
      if (id.epId || id.seasonId) return await this.resolveBangumiCid(id, signal);

      const pageIndex = this.extractPageIndex();
      const query = id.bvid ? `bvid=${encodeURIComponent(id.bvid)}` : `aid=${encodeURIComponent(id.aid)}`;
      const resp = await fetch(`https://api.bilibili.com/x/player/pagelist?${query}`, { signal });
      const json = await resp.json();
      if (json && json.code === 0 && Array.isArray(json.data)) {
        const pageData = json.data.find(item => item.page === pageIndex) || json.data[0];
        return pageData?.cid || null;
      }
    } catch (err) {
      if (!signal?.aborted) console.warn('[DanmakuProvider] 获取 CID 失败:', err);
    }

    return null;
  }

  async resolveBangumiCid({ epId, seasonId }, signal) {
    const query = epId ? `ep_id=${epId}` : `season_id=${seasonId}`;
    const resp = await fetch(`https://api.bilibili.com/pgc/view/web/season?${query}`, { signal });
    const json = await resp.json();
    const season = json?.result;
    if (!season) return null;

    const main = season.episodes || [];
    if (epId) {
      const extras = (season.section || []).flatMap(sec => sec.episodes || []);
      return main.concat(extras).find(ep => String(ep.id) === epId)?.cid || null;
    }
    // ss 链接不含具体集数（可能续播到任意一集），仅单集内容可以确定，宁缺勿错
    return main.length === 1 ? main[0].cid : null;
  }

  /**
   * 抓取当前视频的全量 XML 弹幕并解析
   * @param {AbortSignal} [signal] 切换视频时用于取消请求
   * @returns {Promise<Array<{ id: string, time: number, text: string }>>}
   */
  async fetchAllDanmakus(signal) {
    const cid = await this.resolveCid(signal);
    if (signal?.aborted) return [];

    if (!cid) {
      console.warn('[DanmakuProvider] 未能获取到当前视频的 CID，无法拉取弹幕');
      return [];
    }

    this.currentCid = cid;

    console.log(`[DanmakuProvider] 开始拉取弹幕: CID=${cid}`);

    try {
      const url = `https://comment.bilibili.com/${cid}.xml`;
      const resp = await fetch(url, { signal });
      const xmlText = await resp.text();

      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
      const dNodes = xmlDoc.getElementsByTagName('d');

      const danmakus = [];
      for (let i = 0; i < dNodes.length; i++) {
        const node = dNodes[i];
        const pAttr = node.getAttribute('p');
        const text = node.textContent;

        if (pAttr && text) {
          // p 属性格式: 播放时间(秒), 弹幕类型, 字号, 颜色, 发送时间戳, 弹幕池, 用户ID, 记录ID
          const parts = pAttr.split(',');
          const time = parseFloat(parts[0]);
          const id = parts[7] || `dm_${i}`;

          if (!isNaN(time) && text.trim().length > 0) {
            danmakus.push({
              id: id,
              time: time,
              text: text.trim()
            });
          }
        }
      }

      // 按时间升序排序
      danmakus.sort((a, b) => a.time - b.time);
      this.cachedList = danmakus;
      console.log(`[DanmakuProvider] 弹幕加载成功，共解析出 ${danmakus.length} 条弹幕`);
      return danmakus;
    } catch (err) {
      if (!signal?.aborted) console.error('[DanmakuProvider] 拉取 XML 弹幕异常:', err);
      return [];
    }
  }

  /**
   * 启动实时 DOM 监听（针对动态弹幕流或 XML 兜底）
   */
  attachDomObserver(videoElement, onNewDanmaku) {
    this.detachDomObserver();
    this.onNewDanmakuCallback = onNewDanmaku;

    // 寻找 B 站播放器弹幕层容器
    const findContainer = () => {
      return document.querySelector('.bpx-player-row-dm-wrap') ||
             document.querySelector('.bpx-player-dm-wrap') ||
             document.querySelector('.bilibili-player-danmaku-item');
    };

    const container = findContainer();
    if (!container) return;

    this.domObserver = new MutationObserver((mutations) => {
      if (!videoElement) return;
      const currentTime = videoElement.currentTime;

      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const text = node.textContent?.trim();
            if (text && typeof this.onNewDanmakuCallback === 'function') {
              this.onNewDanmakuCallback({
                id: 'dom_' + Math.random().toString(36).substring(2),
                time: currentTime,
                text: text
              });
            }
          }
        }
      }
    });

    this.domObserver.observe(container, { childList: true, subtree: true });
  }

  detachDomObserver() {
    if (this.domObserver) {
      this.domObserver.disconnect();
      this.domObserver = null;
    }
  }
}


// ===== ui/floating-panel.js =====

/**
 * BiliDanmakuTTS - 悬浮控制面板组件
 * 核心职责：在 B 站视频页右下角注入精致的拟物化/毛玻璃悬浮窗与实时字幕浮层。
 */

const BILI_TTS_SETTINGS_KEY = 'bili_tts_settings';

const DEFAULT_BILI_TTS_SETTINGS = {
  enabled: true,            // 启用弹幕朗读 (Alt+D)
  onlyWhenHidden: false,    // 仅切Tab/后台时朗读
  autoPip: true,            // 切Tab自动开启小窗
  volumeAutoFollow: true,   // 朗读音量是否跟随视频
  customVolume: 1.0,        // 独立设定音量 (0.0 ~ 1.0)
  speechRate: 1.15,         // 朗读语速 (0.8 ~ 2.0)
  pauseBehavior: 'finish',  // 视频暂停时 ('finish' | 'stop')
  duckingEnabled: true,     // 视频原音压限开关
  duckingFactor: 0.35,      // 原音压低程度 (0.1 ~ 0.8)
  filterMode: 'smart',      // 过滤模式 ('smart' | 'highlight' | 'all')
  voiceName: '',            // 朗读人音色
  activeTab: 'basic'        // 上次停留在哪个选项卡 ('basic' | 'audio')
};

function getBiliTTSSettings() {
  let s = Object.assign({}, DEFAULT_BILI_TTS_SETTINGS);
  try {
    const raw = localStorage.getItem(BILI_TTS_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        s = Object.assign(s, parsed);
      }
    }
  } catch (e) {}

  // 向上兼容旧版独立键
  try {
    const oldPause = localStorage.getItem('bili_tts_pause_pref');
    if (oldPause === 'stop' || oldPause === 'finish') s.pauseBehavior = oldPause;
    const oldVolRaw = localStorage.getItem('bili_tts_vol_pref');
    if (oldVolRaw) {
      const oldVol = JSON.parse(oldVolRaw);
      if (oldVol && typeof oldVol === 'object') {
        if (typeof oldVol.autoFollow === 'boolean') s.volumeAutoFollow = oldVol.autoFollow;
        if (typeof oldVol.volume === 'number') s.customVolume = oldVol.volume;
      }
    }
  } catch (e) {}

  // 旧版油猴脚本用 'high' 表示仅高能模式
  if (s.filterMode === 'high') s.filterMode = 'highlight';

  return s;
}

function updateBiliTTSSettings(patch) {
  try {
    const s = getBiliTTSSettings();
    Object.assign(s, patch);
    localStorage.setItem(BILI_TTS_SETTINGS_KEY, JSON.stringify(s));

    if ('pauseBehavior' in patch) {
      localStorage.setItem('bili_tts_pause_pref', patch.pauseBehavior);
    }
    if ('volumeAutoFollow' in patch || 'customVolume' in patch) {
      localStorage.setItem('bili_tts_vol_pref', JSON.stringify({
        autoFollow: s.volumeAutoFollow,
        volume: s.customVolume
      }));
    }
    return s;
  } catch (e) {
    return DEFAULT_BILI_TTS_SETTINGS;
  }
}

if (typeof window !== 'undefined') {
  window.BiliTTSSettings = {
    get: getBiliTTSSettings,
    update: updateBiliTTSSettings,
    DEFAULT: DEFAULT_BILI_TTS_SETTINGS
  };
}

// 扩展版读取 manifest；油猴版由构建脚本注入 BILI_TTS_VERSION
function getVersion() {
  return typeof BILI_TTS_VERSION !== 'undefined' ? BILI_TTS_VERSION : chrome.runtime.getManifest().version;
}

class FloatingPanel {
  constructor(options = {}) {
    this.options = Object.assign({
      onToggle: null,
      onOnlyHiddenChange: null,
      onPipToggle: null,
      onAutoPipChange: null,
      onDuckingChange: null,
      onRateChange: null,
      onVoiceChange: null,
      onFilterModeChange: null,
      onPauseBehaviorChange: null,
      onVolumeChange: null,
      onAutoFollowVolumeChange: null,
      onTestClick: null
    }, options);

    this.settings = getBiliTTSSettings();
    this.container = null;
    this.toast = null;
    this.isExpanded = false;
    this.autoFollowVolume = this.settings.volumeAutoFollow;
    this.customVolume = this.settings.customVolume;
    this.selectedVoiceName = this.settings.voiceName || '';
    this.initDOM();
  }

  /**
   * 外部同步当前视频播放器音量 (0.0 ~ 1.0)
   */
  updateVideoVolume(volRatio) {
    const pct = Math.round(volRatio * 100);
    if (this.autoFollowVolume) {
      const slider = document.getElementById('bili-tts-vol-slider');
      const val = document.getElementById('bili-tts-vol-val');
      const status = document.getElementById('bili-tts-vol-status');
      const resetBtn = document.getElementById('bili-tts-vol-reset-btn');
      if (slider) slider.value = pct;
      if (val) val.textContent = `跟随视频 (${pct}%)`;
      if (status) status.textContent = `跟随 B 站播放器音量 (${pct}%)`;
      if (resetBtn) resetBtn.style.display = 'none';
    }
  }

  initDOM() {
    if (document.getElementById('bili-tts-container')) return;

    const s = this.settings;

    // 1. 创建悬浮主容器并恢复用户记忆位置
    const container = document.createElement('div');
    container.id = 'bili-tts-container';

    let savedPos = null;
    try {
      savedPos = JSON.parse(localStorage.getItem('bili_tts_pill_pos'));
    } catch (e) {}

    const dock = savedPos?.dock || 'right';
    const topPx = savedPos?.topPx || Math.max(120, Math.floor(window.innerHeight * 0.65));
    container.setAttribute('data-dock', dock);
    container.setAttribute('data-v-align', topPx < 380 ? 'down' : 'up');
    container.style.top = `${Math.max(60, Math.min(window.innerHeight - 80, topPx))}px`;
    if (dock === 'left') {
      container.style.left = '12px';
      container.style.right = 'auto';
    } else {
      container.style.left = 'auto';
      container.style.right = '12px';
    }

    const volPct = Math.round((s.customVolume || 1.0) * 100);
    const duckPct = Math.round((s.duckingFactor || 0.35) * 100);
    const rateVal = (s.speechRate || 1.15).toFixed(2);
    const rateSliderVal = Math.round((s.speechRate || 1.15) * 100);
    const isBasicTab = s.activeTab !== 'audio';

    container.innerHTML = `
      <!-- 最小化胶囊（极简精致设计：仅保留麦克风图标与当前状态徽章，短小美观不挡选集与进度条） -->
      <div class="bili-tts-pill active${s.enabled ? '' : ' disabled'}" id="bili-tts-pill" title="点击展开设置，按住可拖动">
        <div class="bili-tts-pill-icon">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
        </div>
        <div class="bili-tts-pulse" id="bili-tts-pulse" style="display: none;"></div>
        <div class="bili-tts-pill-badge" id="bili-tts-badge">就绪</div>
      </div>

      <!-- 展开的详细控制卡片 -->
      <div class="bili-tts-card hidden" id="bili-tts-card">
        <!-- 顶部固定标题栏 -->
        <div class="bili-tts-card-header">
          <div class="bili-tts-card-title">
            <span>息屏听弹幕助手</span>
            <span class="bili-tts-version-badge">v${getVersion()}</span>
          </div>
          <button class="bili-tts-close-btn" id="bili-tts-close" title="关闭 (点击外部任意处也可关闭)">✕</button>
        </div>

        <!-- 二级导航标签页 -->
        <div class="bili-tts-tabs">
          <button class="bili-tts-tab-btn ${isBasicTab ? 'active' : ''}" id="bili-tab-btn-basic" data-tab="basic">常用设置</button>
          <button class="bili-tts-tab-btn ${!isBasicTab ? 'active' : ''}" id="bili-tab-btn-audio" data-tab="audio">音频与降噪</button>
        </div>

        <!-- 可滚动内容主体 -->
        <div class="bili-tts-card-body" id="bili-tts-card-body">
          <!-- 标签页 1: 常用控制 -->
          <div class="bili-tts-tab-content" id="bili-tab-content-basic" style="display: ${isBasicTab ? 'flex' : 'none'};">
            <!-- 开启/关闭主开关 -->
            <div class="bili-tts-row">
              <span class="bili-tts-label">启用弹幕朗读 (Alt+D)</span>
              <label class="bili-tts-switch">
                <input type="checkbox" id="bili-tts-enable-switch" ${s.enabled ? 'checked' : ''}>
                <span class="bili-tts-slider"></span>
              </label>
            </div>

            <!-- 仅切Tab/后台时朗读 -->
            <div class="bili-tts-row">
              <div class="bili-tts-label-group">
                <span class="bili-tts-label">仅切Tab/后台时朗读</span>
                <span class="bili-tts-sub-label">看视频时静音，切换到其他Tab时朗读</span>
              </div>
              <label class="bili-tts-switch">
                <input type="checkbox" id="bili-tts-hidden-only-switch" ${s.onlyWhenHidden ? 'checked' : ''}>
                <span class="bili-tts-slider"></span>
              </label>
            </div>

            <!-- 切Tab自动开启画中画小窗 -->
            <div class="bili-tts-row">
              <div class="bili-tts-label-group">
                <span class="bili-tts-label">切Tab自动开启小窗</span>
                <span class="bili-tts-sub-label">离开页面自动弹出画中画，常驻桌面</span>
              </div>
              <label class="bili-tts-switch">
                <input type="checkbox" id="bili-tts-auto-pip-switch" ${s.autoPip ? 'checked' : ''}>
                <span class="bili-tts-slider"></span>
              </label>
            </div>

            <!-- 朗读音量滑块（默认跟随原视频音量，也可独立自由调节） -->
            <div class="bili-tts-range-wrap">
              <div class="bili-tts-range-header">
                <span>朗读音量</span>
                <span id="bili-tts-vol-val">${s.volumeAutoFollow ? '跟随视频 (100%)' : `${volPct}% (自定义)`}</span>
              </div>
              <input type="range" class="bili-tts-range-input" id="bili-tts-vol-slider" min="0" max="100" value="${s.volumeAutoFollow ? '100' : volPct}">
              <div class="bili-tts-vol-hint">
                <span id="bili-tts-vol-status">${s.volumeAutoFollow ? '默认跟随 B 站播放器音量' : `独立设定音量: ${volPct}%`}</span>
                <button class="bili-tts-link-btn" id="bili-tts-vol-reset-btn" style="display: ${s.volumeAutoFollow ? 'none' : 'inline-block'};">恢复跟随视频</button>
              </div>
            </div>

            <!-- 基础语速滑块 -->
            <div class="bili-tts-range-wrap">
              <div class="bili-tts-range-header">
                <span>朗读语速</span>
                <span id="bili-tts-rate-val">${rateVal}x</span>
              </div>
              <input type="range" class="bili-tts-range-input" id="bili-tts-rate-slider" min="80" max="200" value="${rateSliderVal}">
            </div>

            <!-- 视频暂停时的朗读行为 -->
            <div class="bili-tts-range-wrap">
              <span class="bili-tts-label">视频暂停时</span>
              <select class="bili-tts-select" id="bili-tts-pause-behavior">
                <option value="finish"${s.pauseBehavior === 'finish' ? ' selected' : ''}>读完当前条即停 (推荐)</option>
                <option value="stop"${s.pauseBehavior === 'stop' ? ' selected' : ''}>立即掐断朗读</option>
              </select>
            </div>
          </div>

          <!-- 标签页 2: 降噪与音效 -->
          <div class="bili-tts-tab-content" id="bili-tab-content-audio" style="display: ${!isBasicTab ? 'flex' : 'none'};">
            <!-- 原音频侧链压限 (Ducking) 开关 -->
            <div class="bili-tts-row">
              <div class="bili-tts-label-group">
                <span class="bili-tts-label">视频原音压限 (Ducking)</span>
                <span class="bili-tts-sub-label">朗读时自动按比例压低视频原声</span>
              </div>
              <label class="bili-tts-switch">
                <input type="checkbox" id="bili-tts-duck-switch" ${s.duckingEnabled ? 'checked' : ''}>
                <span class="bili-tts-slider"></span>
              </label>
            </div>

            <!-- 压音程度滑块 -->
            <div class="bili-tts-range-wrap">
              <div class="bili-tts-range-header">
                <span>原音压低程度</span>
                <span id="bili-tts-duck-val">压低至 ${duckPct}%</span>
              </div>
              <input type="range" class="bili-tts-range-input" id="bili-tts-duck-slider" min="10" max="80" value="${duckPct}">
            </div>

            <!-- 过滤模式选择 -->
            <div class="bili-tts-range-wrap">
              <span class="bili-tts-label">过滤模式</span>
              <select class="bili-tts-select" id="bili-tts-filter-mode">
                <option value="smart"${s.filterMode === 'smart' ? ' selected' : ''}>智能模式 (推荐: 过滤水词 + 高能加权)</option>
                <option value="highlight"${s.filterMode === 'highlight' ? ' selected' : ''}>仅高能弹幕 (强力降噪，不打扰正片)</option>
                <option value="all"${s.filterMode === 'all' ? ' selected' : ''}>全部朗读 (全量播报，建议提高语速)</option>
              </select>
            </div>

            <!-- TTS 音色选择 -->
            <div class="bili-tts-range-wrap">
              <span class="bili-tts-label">朗读人音色</span>
              <select class="bili-tts-select" id="bili-tts-voice-select">
                <option value="">默认优选中文音色</option>
              </select>
            </div>
          </div>
        </div>

        <!-- 底部固定操作栏 -->
        <div class="bili-tts-card-footer">
          <!-- 统计面板 -->
          <div class="bili-tts-stats-bar">
            <div>
              <div class="bili-tts-stat-num" id="bili-stat-total">0</div>
              <div class="bili-tts-stat-lbl">已抓取</div>
            </div>
            <div>
              <div class="bili-tts-stat-num" id="bili-stat-spoken" style="color: #10B981;">0</div>
              <div class="bili-tts-stat-lbl">已朗读</div>
            </div>
            <div>
              <div class="bili-tts-stat-num" id="bili-stat-filtered" style="color: #9499A0;">0</div>
              <div class="bili-tts-stat-lbl">已过滤</div>
            </div>
          </div>

          <div class="bili-tts-btn-group">
            <button class="bili-tts-btn bili-tts-btn-pip" id="bili-tts-pip-action-btn">开启 / 退出 画中画小窗</button>
            <button class="bili-tts-btn" id="bili-tts-test-btn">试听高能弹幕与原音压限效果</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(container);
    this.container = container;

    // 2. 创建实时朗读浮层字幕 (Toast)
    const toast = document.createElement('div');
    toast.id = 'bili-tts-toast';
    toast.innerHTML = `
      <span class="bili-tts-toast-icon">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
      </span>
      <span id="bili-tts-toast-text">正在朗读...</span>
    `;
    document.body.appendChild(toast);
    this.toast = toast;

    this.bindEvents();
    this.initDraggable();
  }

  closeCard() {
    if (!this.isExpanded) return;
    this.isExpanded = false;
    const card = document.getElementById('bili-tts-card');
    if (card) card.classList.add('hidden');
    if (this._resetIdle) this._resetIdle();
  }

  openCard() {
    const card = document.getElementById('bili-tts-card');
    if (!card) return;
    this.isExpanded = true;
    card.classList.remove('hidden');
    this.adjustCardPosition();
  }

  toggleCard() {
    if (this.isExpanded) {
      this.closeCard();
    } else {
      this.openCard();
    }
  }

  adjustCardPosition() {
    const card = document.getElementById('bili-tts-card');
    if (!card || !this.container) return;
    const containerRect = this.container.getBoundingClientRect();
    const winH = window.innerHeight;

    // 计算胶囊上方与下方的安全可用像素空间
    const spaceAbove = containerRect.top - 16;
    const spaceBelow = winH - containerRect.bottom - 16;

    // 当上方空间充裕（>= 320px）或上方比下方更大时，向上展开；否则向下展开
    const popUp = spaceAbove >= 320 || spaceAbove >= spaceBelow;
    this.container.setAttribute('data-v-align', popUp ? 'up' : 'down');

    // 动态限制卡片最大高度，确保顶底永远至少留出 16px 边距，绝不溢出屏幕！
    const maxAvailable = popUp ? spaceAbove : spaceBelow;
    const targetMaxH = Math.max(260, Math.min(520, Math.floor(maxAvailable)));
    card.style.maxHeight = `${targetMaxH}px`;
  }

  initDraggable() {
    const pill = document.getElementById('bili-tts-pill');
    const container = this.container;
    if (!pill || !container) return;

    let isPointerDown = false;
    let hasDragged = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    let idleTimer = null;

    const resetIdleTimer = () => {
      clearTimeout(idleTimer);
      pill.classList.remove('idle');
      if (!this.isExpanded) {
        idleTimer = setTimeout(() => {
          pill.classList.add('idle');
        }, 3500);
      }
    };
    this._resetIdle = resetIdleTimer;

    pill.addEventListener('mouseenter', () => {
      clearTimeout(idleTimer);
      pill.classList.remove('idle');
    });

    pill.addEventListener('mouseleave', () => {
      resetIdleTimer();
    });

    const onPointerDown = (clientX, clientY) => {
      isPointerDown = true;
      hasDragged = false;
      startX = clientX;
      startY = clientY;
      const rect = container.getBoundingClientRect();
      startLeft = rect.left;
      startTop = rect.top;
      container.classList.remove('snapping');
      clearTimeout(idleTimer);
      pill.classList.remove('idle');
    };

    const onPointerMove = (clientX, clientY) => {
      if (!isPointerDown) return;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (!hasDragged && Math.hypot(dx, dy) > 5) {
        hasDragged = true;
        container.classList.add('dragging');
      }

      if (hasDragged) {
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const rect = container.getBoundingClientRect();
        const newLeft = Math.max(6, Math.min(winW - rect.width - 6, startLeft + dx));
        const newTop = Math.max(50, Math.min(winH - rect.height - 20, startTop + dy));

        container.style.left = `${newLeft}px`;
        container.style.right = 'auto';
        container.style.top = `${newTop}px`;
        container.style.bottom = 'auto';
      }
    };

    const onPointerUp = () => {
      if (!isPointerDown) return;
      isPointerDown = false;

      if (hasDragged) {
        container.classList.remove('dragging');
        container.classList.add('snapping');

        const rect = container.getBoundingClientRect();
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const isLeft = (rect.left + rect.width / 2) < (winW / 2);
        const dock = isLeft ? 'left' : 'right';
        const finalTop = Math.max(60, Math.min(winH - 80, rect.top));

        container.setAttribute('data-dock', dock);
        container.setAttribute('data-v-align', finalTop < 380 ? 'down' : 'up');
        container.style.top = `${finalTop}px`;
        container.style.bottom = 'auto';

        if (isLeft) {
          container.style.left = '12px';
          container.style.right = 'auto';
        } else {
          container.style.left = 'auto';
          container.style.right = '12px';
        }

        try {
          localStorage.setItem('bili_tts_pill_pos', JSON.stringify({
            dock: dock,
            topPx: finalTop
          }));
        } catch (e) {}

        setTimeout(() => {
          container.classList.remove('snapping');
        }, 300);

        resetIdleTimer();
      } else {
        this.toggleCard();
      }
    };

    pill.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      onPointerDown(e.clientX, e.clientY);
    });

    window.addEventListener('mousemove', (e) => {
      onPointerMove(e.clientX, e.clientY);
    });

    window.addEventListener('mouseup', () => {
      onPointerUp();
    });

    pill.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) {
        onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      onPointerUp();
    });

    resetIdleTimer();
  }

  bindEvents() {
    const card = document.getElementById('bili-tts-card');
    const pill = document.getElementById('bili-tts-pill');
    const closeBtn = document.getElementById('bili-tts-close');
    const enableSwitch = document.getElementById('bili-tts-enable-switch');
    const duckSwitch = document.getElementById('bili-tts-duck-switch');
    const duckSlider = document.getElementById('bili-tts-duck-slider');
    const duckVal = document.getElementById('bili-tts-duck-val');
    const rateSlider = document.getElementById('bili-tts-rate-slider');
    const rateVal = document.getElementById('bili-tts-rate-val');
    const filterSelect = document.getElementById('bili-tts-filter-mode');
    const voiceSelect = document.getElementById('bili-tts-voice-select');
    const testBtn = document.getElementById('bili-tts-test-btn');

    // 外部点击自动关闭卡片
    document.addEventListener('pointerdown', (e) => {
      if (!this.isExpanded) return;
      if (this.container && !this.container.contains(e.target)) {
        this.closeCard();
      }
    });

    // 点击胶囊展开/折叠已交由 initDraggable 的轻触与拖拽分离器处理
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeCard();
    });

    // 标签页切换
    const tabBtns = card.querySelectorAll('.bili-tts-tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetTab = btn.getAttribute('data-tab');
        this.settings.activeTab = targetTab;
        updateBiliTTSSettings({ activeTab: targetTab });
        tabBtns.forEach(b => b.classList.toggle('active', b === btn));
        const basicContent = document.getElementById('bili-tab-content-basic');
        const audioContent = document.getElementById('bili-tab-content-audio');
        if (basicContent && audioContent) {
          basicContent.style.display = targetTab === 'basic' ? 'flex' : 'none';
          audioContent.style.display = targetTab === 'audio' ? 'flex' : 'none';
        }
        this.adjustCardPosition();
      });
    });

    // 开关监听
    enableSwitch.addEventListener('change', (e) => {
      const isEnabled = e.target.checked;
      this.settings.enabled = isEnabled;
      updateBiliTTSSettings({ enabled: isEnabled });
      pill.classList.toggle('disabled', !isEnabled);
      if (this.options.onToggle) this.options.onToggle(isEnabled);
    });

    // 仅切Tab/后台时朗读开关监听
    const hiddenOnlySwitch = document.getElementById('bili-tts-hidden-only-switch');
    if (hiddenOnlySwitch) {
      hiddenOnlySwitch.addEventListener('change', (e) => {
        this.settings.onlyWhenHidden = e.target.checked;
        updateBiliTTSSettings({ onlyWhenHidden: e.target.checked });
        if (this.options.onOnlyHiddenChange) {
          this.options.onOnlyHiddenChange(e.target.checked);
        }
      });
    }

    // 压音开关与滑块
    duckSwitch.addEventListener('change', (e) => {
      this.settings.duckingEnabled = e.target.checked;
      updateBiliTTSSettings({ duckingEnabled: e.target.checked });
      if (this.options.onDuckingChange) {
        this.options.onDuckingChange(e.target.checked, parseFloat(duckSlider.value) / 100);
      }
    });

    duckSlider.addEventListener('input', (e) => {
      const pct = e.target.value;
      duckVal.textContent = `压低至 ${pct}%`;
      const factor = parseFloat(pct) / 100;
      this.settings.duckingFactor = factor;
      updateBiliTTSSettings({ duckingFactor: factor });
      if (this.options.onDuckingChange) {
        this.options.onDuckingChange(duckSwitch.checked, factor);
      }
    });

    // 朗读音量滑块与恢复跟随视频按钮
    const volSlider = document.getElementById('bili-tts-vol-slider');
    const volVal = document.getElementById('bili-tts-vol-val');
    const volStatus = document.getElementById('bili-tts-vol-status');
    const volResetBtn = document.getElementById('bili-tts-vol-reset-btn');

    if (volSlider) {
      volSlider.addEventListener('input', (e) => {
        const pct = parseInt(e.target.value, 10);
        this.autoFollowVolume = false;
        this.customVolume = pct / 100;
        this.settings.volumeAutoFollow = false;
        this.settings.customVolume = pct / 100;
        updateBiliTTSSettings({ volumeAutoFollow: false, customVolume: pct / 100 });
        if (volVal) volVal.textContent = `${pct}% (自定义)`;
        if (volStatus) volStatus.textContent = `独立设定音量: ${pct}%`;
        if (volResetBtn) volResetBtn.style.display = 'inline-block';
        if (this.options.onVolumeChange) {
          this.options.onVolumeChange(pct / 100, false);
        }
      });
    }

    if (volResetBtn) {
      volResetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.autoFollowVolume = true;
        this.settings.volumeAutoFollow = true;
        updateBiliTTSSettings({ volumeAutoFollow: true });
        volResetBtn.style.display = 'none';
        if (this.options.onAutoFollowVolumeChange) {
          this.options.onAutoFollowVolumeChange(true);
        }
      });
    }

    // 语速滑块
    rateSlider.addEventListener('input', (e) => {
      const rate = (parseInt(e.target.value, 10) / 100).toFixed(2);
      rateVal.textContent = `${rate}x`;
      const rateNum = parseFloat(rate);
      this.settings.speechRate = rateNum;
      updateBiliTTSSettings({ speechRate: rateNum });
      if (this.options.onRateChange) {
        this.options.onRateChange(rateNum);
      }
    });

    // 过滤模式
    filterSelect.addEventListener('change', (e) => {
      this.settings.filterMode = e.target.value;
      updateBiliTTSSettings({ filterMode: e.target.value });
      if (this.options.onFilterModeChange) {
        this.options.onFilterModeChange(e.target.value);
      }
    });

    // 音色选择
    voiceSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      this.selectedVoiceName = val;
      this.settings.voiceName = val;
      updateBiliTTSSettings({ voiceName: val });
      if (this.options.onVoiceChange) {
        this.options.onVoiceChange(val);
      }
    });

    // 视频暂停时朗读行为
    const pauseSelect = document.getElementById('bili-tts-pause-behavior');
    if (pauseSelect) {
      pauseSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        this.settings.pauseBehavior = val;
        updateBiliTTSSettings({ pauseBehavior: val });
        if (this.options.onPauseBehaviorChange) {
          this.options.onPauseBehaviorChange(val);
        }
      });
    }

    // 画中画小窗按钮
    const pipBtn = document.getElementById('bili-tts-pip-btn');
    const pipActionBtn = document.getElementById('bili-tts-pip-action-btn');
    const autoPipSwitch = document.getElementById('bili-tts-auto-pip-switch');

    const handlePipToggle = (e) => {
      e.stopPropagation();
      if (this.options.onPipToggle) {
        this.options.onPipToggle();
      }
    };

    if (pipBtn) {
      pipBtn.addEventListener('click', handlePipToggle);
      pipBtn.addEventListener('mousedown', (e) => e.stopPropagation());
      pipBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    }
    if (pipActionBtn) pipActionBtn.addEventListener('click', handlePipToggle);

    if (autoPipSwitch) {
      autoPipSwitch.addEventListener('change', (e) => {
        this.settings.autoPip = e.target.checked;
        updateBiliTTSSettings({ autoPip: e.target.checked });
        if (this.options.onAutoPipChange) {
          this.options.onAutoPipChange(e.target.checked);
        }
      });
    }

    // 试听测试按钮
    testBtn.addEventListener('click', () => {
      if (this.options.onTestClick) {
        this.options.onTestClick();
      }
    });
  }

  populateVoices(voices) {
    const select = document.getElementById('bili-tts-voice-select');
    if (!select || !voices || voices.length === 0) return;

    // 列表没有变化时不重建，避免打断用户正在进行的选择
    const signature = voices.map(v => `${v.name}|${v.lang}`).join('\n');
    if (signature === this._voicesSignature) return;
    this._voicesSignature = signature;

    select.innerHTML = '<option value="">默认优选中文音色</option>';
    voices.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.name;
      opt.textContent = `${v.name} (${v.lang})`;
      select.appendChild(opt);
    });

    // 恢复记忆的音色选择
    if (voices.some(v => v.name === this.selectedVoiceName)) {
      select.value = this.selectedVoiceName;
    }
  }

  showToast(text) {
    const toast = this.toast;
    const toastText = document.getElementById('bili-tts-toast-text');
    const pulse = document.getElementById('bili-tts-pulse');
    if (!toast || !toastText) return;

    toastText.textContent = text;
    toast.classList.add('visible');
    if (pulse) pulse.style.display = 'block';
  }

  hideToast() {
    const toast = this.toast;
    const pulse = document.getElementById('bili-tts-pulse');
    if (toast) toast.classList.remove('visible');
    if (pulse) pulse.style.display = 'none';
  }

  setBadge(text, state = 'default') {
    const badge = document.getElementById('bili-tts-badge');
    if (!badge) return;
    badge.textContent = text;
    badge.classList.remove('muted', 'active-bg');
    if (state === 'muted') {
      badge.classList.add('muted');
    } else if (state === 'active') {
      badge.classList.add('active-bg');
    }
  }

  updateStats(stats) {
    const elTotal = document.getElementById('bili-stat-total');
    const elSpoken = document.getElementById('bili-stat-spoken');
    const elFiltered = document.getElementById('bili-stat-filtered');

    if (elTotal) elTotal.textContent = stats.total || 0;
    if (elSpoken) elSpoken.textContent = stats.spoken || 0;
    if (elFiltered) elFiltered.textContent = stats.filtered || 0;
  }
}


// ===== content.js =====

/**
 * BiliDanmakuTTS - Content Script 核心编排入口
 * 职责：连接播放器、数据提供者、调度器、TTS 混音引擎与悬浮 UI。
 */

(function () {
  console.log('[BiliDanmakuTTS] 插件已加载，准备初始化...');

  const settings = (typeof window !== 'undefined' && window.BiliTTSSettings)
    ? window.BiliTTSSettings.get()
    : {
        enabled: true,
        onlyWhenHidden: false,
        autoPip: true,
        speechRate: 1.15,
        pauseBehavior: 'finish',
        duckingEnabled: true,
        duckingFactor: 0.35,
        filterMode: 'smart',
        voiceName: '',
        volumeAutoFollow: true,
        customVolume: 1.0
      };

  let scheduler = null;
  let ttsEngine = null;
  let provider = null;
  let panel = null;
  let videoEl = null;
  let tickTimer = null;
  let isEnabled = settings.enabled;
  let onlyWhenHidden = settings.onlyWhenHidden;
  let pauseBehavior = settings.pauseBehavior;
  let autoPipEnabled = settings.autoPip;
  let currentVideoKey = null;
  let connection = null; // 当前视频连接的 AbortController，切换视频时统一解绑监听与请求

  function updateBadgeState() {
    if (!panel) return;
    if (!isEnabled) {
      panel.setBadge('已暂停', 'muted');
    } else if (onlyWhenHidden) {
      if (document.hidden) {
        panel.setBadge('后台朗读中', 'active');
      } else {
        panel.setBadge('前台静音(切Tab读)', 'muted');
      }
    } else {
      panel.setBadge('全时朗读', 'active');
    }
  }

  async function togglePiP() {
    if (!videoEl) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await videoEl.requestPictureInPicture();
      }
    } catch (err) {
      console.warn('[BiliDanmakuTTS] 切换画中画失败:', err);
    }
  }

  function applyAutoPip() {
    if (!videoEl) return;
    if ('autoPictureInPicture' in videoEl) {
      videoEl.autoPictureInPicture = autoPipEnabled;
    }
    if (autoPipEnabled) {
      videoEl.setAttribute('autopictureinpicture', '');
    } else {
      videoEl.removeAttribute('autopictureinpicture');
    }
  }

  function init() {
    // 1. 根据记忆偏好实例化调度器与 TTS 引擎
    let minPri = 15;
    if (settings.filterMode === 'highlight') minPri = 25;
    else if (settings.filterMode === 'all') minPri = 0;

    scheduler = new DanmakuScheduler({
      baseSpeechRate: settings.speechRate,
      minPriorityToSpeak: minPri
    });

    ttsEngine = new TTSEngine({
      duckingEnabled: settings.duckingEnabled,
      duckingFactor: settings.duckingFactor,
      baseRate: settings.speechRate,
      voiceName: settings.voiceName,
      autoFollowVideoVolume: settings.volumeAutoFollow,
      volume: settings.volumeAutoFollow ? null : settings.customVolume
    });

    provider = new DanmakuProvider();

    // 2. 实例化 UI 面板
    panel = new FloatingPanel({
      onToggle: (enabled) => {
        isEnabled = enabled;
        if (!enabled) {
          ttsEngine.stop();
          panel.hideToast();
        }
        updateBadgeState();
      },
      onOnlyHiddenChange: (hiddenOnly) => {
        onlyWhenHidden = hiddenOnly;
        if (onlyWhenHidden && !document.hidden) {
          ttsEngine.stop();
          panel.hideToast();
        }
        updateBadgeState();
      },
      onPipToggle: () => {
        togglePiP();
      },
      onAutoPipChange: (enabled) => {
        autoPipEnabled = enabled;
        applyAutoPip();
      },
      onDuckingChange: (enabled, factor) => {
        ttsEngine.setDucking(enabled, factor);
      },
      onRateChange: (rate) => {
        ttsEngine.options.baseRate = rate;
        scheduler.options.baseSpeechRate = rate;
      },
      onVoiceChange: (voiceName) => {
        ttsEngine.options.voiceName = voiceName;
      },
      onVolumeChange: (vol, autoFollow) => {
        ttsEngine.options.autoFollowVideoVolume = autoFollow;
        ttsEngine.options.volume = vol;
      },
      onAutoFollowVolumeChange: (autoFollow) => {
        ttsEngine.options.autoFollowVideoVolume = true;
        ttsEngine.options.volume = null;
        if (videoEl) {
          panel.updateVideoVolume(videoEl.volume);
        }
      },
      onFilterModeChange: (mode) => {
        if (mode === 'highlight') {
          scheduler.options.minPriorityToSpeak = 25; // 仅高能
        } else if (mode === 'all') {
          scheduler.options.minPriorityToSpeak = 0;  // 全量
        } else {
          scheduler.options.minPriorityToSpeak = 15; // 智能
        }
      },
      onPauseBehaviorChange: (behavior) => {
        pauseBehavior = behavior;
      },
      onTestClick: () => {
        ttsEngine.speak({
          textToSpeak: '试听成功！当前所有选项均已自动保存记忆，换视频或刷新均会保持。',
          rate: ttsEngine.options.baseRate
        });
      }
    });

    // 绑定播放器原音量变化自动通知面板
    ttsEngine.onVideoVolumeChange = (volRatio) => {
      panel.updateVideoVolume(volRatio);
    };

    // 填充声音列表到 UI：音色由浏览器异步加载，何时就绪就何时更新
    ttsEngine.onVoicesChange = (voices) => panel.populateVoices(voices);
    panel.populateVoices(ttsEngine.availableVoices);
    updateBadgeState();
    // 部分浏览器（如 Safari）不触发 voiceschanged，稍后主动再查一次
    setTimeout(() => ttsEngine.initVoices(), 1000);

    // 3. 绑定发音事件与浮层 Toast
    ttsEngine.onSpeechStart = (spokenText) => {
      panel.showToast(`正在朗读: ${spokenText}`);
    };
    ttsEngine.onSpeechEnd = () => {
      panel.hideToast();
    };

    // 4. 定位并监听 <video> 元素
    locateVideoAndStart();

    // 5. 监听浏览器标签页切换 (Page Visibility API)
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden) {
        // 切到其他 Tab：如果开启了切Tab自动小窗
        if (autoPipEnabled && videoEl && !videoEl.paused && !document.pictureInPictureElement) {
          try {
            await videoEl.requestPictureInPicture();
          } catch (e) {
            console.log('[BiliDanmakuTTS] 浏览器自动画中画已尝试');
          }
        }
      } else {
        // 切回当前视频页：静音
        if (onlyWhenHidden) {
          ttsEngine.stop();
          panel.hideToast();
        }
      }
      updateBadgeState();
    });

    // 6. 监听 URL / 视频切换（B 站单页面应用切换视频 P）
    setInterval(() => {
      const videoReplaced = videoEl && !videoEl.isConnected && document.querySelector('video');
      if (provider.getVideoKey() !== currentVideoKey || videoReplaced) {
        console.log('[BiliDanmakuTTS] 检测到页面跳转，重新载入弹幕...');
        locateVideoAndStart();
      }
    }, 1500);

    // 7. 全局快捷键 Alt + D 快速开关
    window.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'd' || e.key === 'D')) {
        const toggleEl = document.getElementById('bili-tts-enable-switch');
        if (toggleEl) {
          toggleEl.click();
        }
      }
    });
  }

  function locateVideoAndStart() {
    // 断开上一个视频：解绑监听、取消未完成的请求、清空旧弹幕
    if (connection) connection.abort();
    connection = new AbortController();
    const { signal } = connection;
    currentVideoKey = provider.getVideoKey();
    clearInterval(tickTimer);
    provider.detachDomObserver();
    ttsEngine.stop();
    scheduler.publicLoad([]);
    videoEl = null;

    let attempts = 0;
    const maxAttempts = 30;

    const interval = setInterval(async () => {
      if (signal.aborted) {
        clearInterval(interval);
        return;
      }
      attempts++;
      const video = document.querySelector('video');

      if (video && video.readyState >= 1) {
        clearInterval(interval);
        videoEl = video;
        ttsEngine.setVideoElement(video);
        applyAutoPip();
        console.log('[BiliDanmakuTTS] 成功绑定播放器视频节点并配置自动小窗');

        // 初始化音量设置（若用户曾手动固定音量则恢复，否则默认跟随播放器原音量）
        const curSettings = (typeof window !== 'undefined' && window.BiliTTSSettings)
          ? window.BiliTTSSettings.get()
          : settings;

        if (!curSettings.volumeAutoFollow && typeof curSettings.customVolume === 'number') {
          ttsEngine.options.autoFollowVideoVolume = false;
          ttsEngine.options.volume = curSettings.customVolume;
          const pct = Math.round(curSettings.customVolume * 100);
          panel.autoFollowVolume = false;
          panel.customVolume = curSettings.customVolume;
          const slider = document.getElementById('bili-tts-vol-slider');
          const val = document.getElementById('bili-tts-vol-val');
          const status = document.getElementById('bili-tts-vol-status');
          const resetBtn = document.getElementById('bili-tts-vol-reset-btn');
          if (slider) slider.value = pct;
          if (val) val.textContent = `${pct}% (自定义)`;
          if (status) status.textContent = `独立设定音量: ${pct}%`;
          if (resetBtn) resetBtn.style.display = 'inline-block';
        } else {
          ttsEngine.options.autoFollowVideoVolume = true;
          panel.autoFollowVolume = true;
          panel.updateVideoVolume(video.volume);
        }

        // 监听视频暂停事件：清空待读队列，杜绝暂停期间连续读下去
        video.addEventListener('pause', () => {
          scheduler.clearQueue();
          if (pauseBehavior === 'stop') {
            ttsEngine.stop();
            panel.hideToast();
          }
        }, { signal });

        // 监听视频恢复播放事件：对齐最新秒数，零陈旧积攒
        video.addEventListener('play', () => {
          scheduler.onSeek(video.currentTime);
        }, { signal });

        // 监听视频进度拖动 Seeking / Seeked
        video.addEventListener('seeking', () => {
          scheduler.clearQueue();
          ttsEngine.stop();
          panel.hideToast();
        }, { signal });

        video.addEventListener('seeked', () => {
          scheduler.onSeek(video.currentTime);
        }, { signal });

        // 播放器在同一节点上换源时进度会归零，需重新对齐
        video.addEventListener('loadedmetadata', () => {
          scheduler.onSeek(video.currentTime);
        }, { signal });

        // 加载全量弹幕
        const danmakus = await provider.fetchAllDanmakus(signal);
        if (signal.aborted) return; // 等待期间已切换到其他视频
        scheduler.publicLoad(danmakus);
        scheduler.onSeek(video.currentTime);
        panel.updateStats(scheduler.getStats());

        // 挂载 DOM 实时监听备用（追加模式，不破坏已有队列与游标）
        provider.attachDomObserver(video, (newDm) => {
          scheduler.addRealtimeDanmaku(newDm);
        });

        // 用户交互唤醒浏览器 Web Speech API 权限
        const unlockAudio = () => {
          if (window.speechSynthesis) {
            window.speechSynthesis.resume();
            try {
              const u = new SpeechSynthesisUtterance('');
              u.volume = 0;
              window.speechSynthesis.speak(u);
            } catch (e) {}
          }
          window.removeEventListener('click', unlockAudio);
          window.removeEventListener('keydown', unlockAudio);
        };
        window.addEventListener('click', unlockAudio, { signal });
        window.addEventListener('keydown', unlockAudio, { signal });

        // 启动时钟脉冲 Tick
        startTickLoop(signal);
      } else if (attempts >= maxAttempts) {
        clearInterval(interval);
        console.warn('[BiliDanmakuTTS] 未能及时找到播放器视频节点');
      }
    }, 500);
  }

  function handleTick() {
    if (!isEnabled || !videoEl || videoEl.paused) {
      return;
    }

    // 核心判定：若开启了“仅切Tab/后台时朗读”，且当前视频页面在前台被用户观看，则静音不读
    if (onlyWhenHidden && !document.hidden) {
      return;
    }

    const currentTime = videoEl.currentTime;
    const speechItem = scheduler.tick(currentTime, ttsEngine.isSpeaking);

    if (speechItem) {
      console.log(`[BiliDanmakuTTS] 播报弹幕 (${currentTime.toFixed(1)}s):`, speechItem.textToSpeak);
      ttsEngine.speak(speechItem);
    }

    // 定时刷新统计面板
    if (Math.random() < 0.2) {
      panel.updateStats(scheduler.getStats());
    }
  }

  function startTickLoop(signal) {
    clearInterval(tickTimer);

    // 1. 高频定时器
    tickTimer = setInterval(handleTick, 120);

    // 2. 视频原生 timeupdate 事件驱动（确保在切换到后台其他 Tab 时不受浏览器定时器限频影响）
    videoEl.addEventListener('timeupdate', handleTick, { signal });

    updateBadgeState();
  }

  // 页面就绪后启动
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

})();
