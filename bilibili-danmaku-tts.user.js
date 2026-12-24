// ==UserScript==
// @name         BiliDanmakuTTS - B站息屏听弹幕助手 (单文件免安装版)
// @namespace    https://github.com/lin/bili-danmaku-tts
// @version      1.0.3
// @description  专为通勤/做家务/息屏听视频设计！智能过滤水弹幕、高频梗折叠、原视频自动侧链压限 (Ducking) 与自然人声播报。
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

(function () {
  'use strict';

  console.log('[BiliDanmakuTTS Userscript] 启动中...');

  // ==========================================
  // 1. 样式注入
  // ==========================================
  const STYLES = `
    #bili-tts-container {
      position: fixed;
      z-index: 9999999;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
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
    .bili-tts-pill:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.18), 0 4px 10px rgba(251, 114, 153, 0.25);
      border-color: #FB7299;
    }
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
    .bili-tts-pill.disabled {
      background: #F1F2F3;
      border-color: #D0D3D6;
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
    .bili-tts-pulse {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10B981;
      animation: biliTtsPulse 1.6s infinite;
    }
    @keyframes biliTtsPulse {
      0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
      70% { transform: scale(1.1); box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
      100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
    }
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
    #bili-tts-container[data-v-align="up"] .bili-tts-card,
    #bili-tts-container:not([data-v-align]) .bili-tts-card {
      bottom: 52px;
      top: auto;
    }
    #bili-tts-container[data-v-align="down"] .bili-tts-card {
      top: 52px;
      bottom: auto;
    }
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
    .bili-tts-tab-btn:hover { color: #18191C; }
    .bili-tts-tab-btn.active {
      background: #FFFFFF;
      color: #FB7299;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
    }
    .bili-tts-card-body {
      overflow-y: auto;
      overflow-x: hidden;
      padding-right: 2px;
      display: flex;
      flex-direction: column;
    }
    .bili-tts-card-body::-webkit-scrollbar { width: 4px; }
    .bili-tts-card-body::-webkit-scrollbar-thumb { background: rgba(0, 0, 0, 0.12); border-radius: 4px; }
    .bili-tts-card-body::-webkit-scrollbar-thumb:hover { background: #FB7299; }
    .bili-tts-tab-content { display: flex; flex-direction: column; gap: 10px; }
    .bili-tts-card-footer {
      display: flex;
      flex-direction: column;
      gap: 8px;
      border-top: 1px solid #F1F2F3;
      padding-top: 8px;
      flex-shrink: 0;
    }
    .bili-tts-btn-group { display: flex; flex-direction: column; gap: 6px; }
    .bili-tts-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .bili-tts-label {
      font-size: 12px;
      font-weight: 500;
      color: #61666D;
    }
    .bili-tts-switch {
      position: relative;
      display: inline-block;
      width: 40px;
      height: 22px;
    }
    .bili-tts-switch input { opacity: 0; width: 0; height: 0; }
    .bili-tts-slider {
      position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0;
      background-color: #E3E5E7; transition: .3s; border-radius: 22px;
    }
    .bili-tts-slider:before {
      position: absolute; content: ""; height: 16px; width: 16px; left: 3px; bottom: 3px;
      background-color: white; transition: .3s; border-radius: 50%; box-shadow: 0 1px 3px rgba(0,0,0,0.2);
    }
    input:checked + .bili-tts-slider { background-color: #FB7299; }
    input:checked + .bili-tts-slider:before { transform: translateX(18px); }
    .bili-tts-range-wrap { display: flex; flex-direction: column; gap: 4px; width: 100%; }
    .bili-tts-range-header { display: flex; justify-content: space-between; font-size: 11px; color: #61666D; }
    .bili-tts-range-input { width: 100%; accent-color: #FB7299; height: 4px; cursor: pointer; }
    .bili-tts-select {
      width: 100%; padding: 6px 10px; border: 1px solid #E3E5E7; border-radius: 8px;
      font-size: 12px; background: white; color: #18191C; outline: none;
    }
    .bili-tts-stats-bar {
      display: flex; justify-content: space-around; background: #F6F7F8;
      border-radius: 8px; padding: 8px 4px; font-size: 11px; text-align: center;
    }
    .bili-tts-stat-num { font-weight: 700; color: #00A1D6; font-size: 13px; }
    .bili-tts-stat-lbl { color: #9499A0; }
    .bili-tts-btn {
      width: 100%; padding: 8px; border-radius: 8px; border: none; background: #FB7299;
      color: white; font-weight: 600; font-size: 12px; cursor: pointer; transition: background 0.2s;
    }
    .bili-tts-btn:hover { background: #E0567E; }
    #bili-tts-toast {
      position: fixed; top: 80px; left: 50%; transform: translateX(-50%) translateY(-20px);
      background: rgba(15, 23, 42, 0.88); backdrop-filter: blur(8px); color: #FFFFFF;
      padding: 8px 18px; border-radius: 20px; font-size: 13px; font-weight: 500;
      display: flex; align-items: center; gap: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.15); opacity: 0; pointer-events: none;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1); z-index: 99999999;
    }
    #bili-tts-toast.visible { opacity: 1; transform: translateX(-50%) translateY(0); }
    .bili-tts-vol-hint { display: flex; justify-content: space-between; align-items: center; font-size: 10px; color: #9499A0; margin-top: 1px; }
    .bili-tts-link-btn { background: none; border: none; color: #00A1D6; font-size: 10px; cursor: pointer; padding: 0; text-decoration: underline; }
    .bili-tts-link-btn:hover { color: #FB7299; }
  `;

  const styleEl = document.createElement('style');
  styleEl.textContent = STYLES;
  document.head.appendChild(styleEl);

  // ==========================================
  // 2. 梗词表与清洗模块
  // ==========================================
  const SLANG_MAP = {
    "AWSL": "啊我死了", "XSWL": "笑死我了", "YYDS": "永远的神", "U1S1": "有一说一",
    "DBQ": "对不起", "ZQSG": "真情实感", "KSWL": "嗑死我了", "BUSH": "不是", "BUSHI": "不是",
    "KDL": "嗑到了", "TQL": "太强了", "NB": "牛逼", "NBBB": "牛逼", "WOC": "卧槽", "WC": "卧槽",
    "DDDD": "懂得都懂",
    "666": "溜溜溜", "6666": "太溜了", "下饭": "这也太下饭了",
    "泪目": "泪目", "爷青回": "爷青回", "下次一定": "下次一定", "双厨狂喜": "双厨狂喜",
    "前方高能": "前方高能预警", "高能预警": "前方高能预警", "完结撒花": "完结撒花"
  };

  const JUNK_PATTERNS = [
    /^[?？!！.~。，、/\\~@#$%^&*()_+\-=\[\]{}|:;"'<>,`·\s]+$/,
    /^[0-9\s]+$/,
    /^(第一|前排|来了|打卡|签到|盖楼|第一集|第一P|第\d+个?)$/i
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

  // ==========================================
  // 3. 调度器核心 (DanmakuScheduler)
  // ==========================================
  class DanmakuScheduler {
    constructor() {
      this.danmakuList = [];
      this.currentIndex = 0;
      this.pendingQueue = [];
      this.spokenCount = 0;
      this.filteredCount = 0;
      this.minPriority = 15;
      this.baseRate = 1.15;
    }

    load(list) {
      this.danmakuList = list.slice().sort((a, b) => a.time - b.time);
      this.currentIndex = 0;
      this.pendingQueue = [];
      this.spokenCount = 0;
      this.filteredCount = 0;
    }

    onSeek(currentTime) {
      this.pendingQueue = [];
      const idx = this.danmakuList.findIndex(d => d.time >= currentTime - 0.2);
      this.currentIndex = idx === -1 ? this.danmakuList.length : idx;
    }

    tick(currentTime, isSpeaking) {
      // 丢弃过期 2.0 秒以上的弹幕
      this.pendingQueue = this.pendingQueue.filter(item => {
        const expired = (currentTime - item.targetTime) > 2.0;
        if (expired) this.filteredCount++;
        return !expired;
      });

      // 拉取当前批次
      const windowEnd = currentTime + 1.2;
      const batch = [];
      while (this.currentIndex < this.danmakuList.length) {
        const d = this.danmakuList[this.currentIndex];
        if (d.time > windowEnd) break;
        if (d.time >= currentTime - 0.2) {
          batch.push(d);
        } else {
          this.filteredCount++;
        }
        this.currentIndex++;
      }

      if (batch.length > 0) {
        const textMap = new Map();
        for (const d of batch) {
          const { cleanText, isJunk, normalizedText } = normalizeDanmaku(d.text);
          if (isJunk || !cleanText) {
            this.filteredCount++;
            continue;
          }
          if (!textMap.has(normalizedText)) {
            textMap.set(normalizedText, { raw: d, clean: cleanText, count: 1 });
          } else {
            textMap.get(normalizedText).count++;
          }
        }

        const validBatch = [];
        textMap.forEach((grp, norm) => {
          let text = grp.clean;
          let priority = 10;
          if (grp.count >= 5) {
            text = (norm === '问号') ? '全屏问号' : (norm === '哈哈') ? '都在哈哈' : `大量弹幕：${text}`;
            priority += 40;
          } else if (grp.count >= 2) {
            text = `${text}，乘${grp.count}`;
            priority += (grp.count * 8);
          }

          if (text.includes('高能') || text.includes('泪目')) priority += 25;

          if (this.minPriority <= 0 || priority >= this.minPriority) {
            validBatch.push({
              textToSpeak: text,
              priority: priority,
              targetTime: grp.raw.time,
              rate: this.baseRate
            });
          } else {
            this.filteredCount++;
          }
        });

        // 【时效优先与队列覆盖】：当前秒数有新弹幕到达时，优先覆盖淘汰陈旧积攒
        if (validBatch.length > 0) {
          const kept = [];
          for (const item of this.pendingQueue) {
            if ((currentTime - item.targetTime) <= 0.8) {
              kept.push(item);
            } else {
              this.filteredCount++;
            }
          }
          this.pendingQueue = kept.concat(validBatch);
        }

        this.pendingQueue.sort((a, b) => b.priority - a.priority);

        // 限制队列最大长度不超过 2 条，杜绝多句连读造成的滞后
        if (this.pendingQueue.length > 2) {
          const discarded = this.pendingQueue.splice(2);
          this.filteredCount += discarded.length;
        }
      }

      if (!isSpeaking && this.pendingQueue.length > 0) {
        const item = this.pendingQueue.shift();
        if (this.pendingQueue.length >= 1) {
          item.rate = Math.min(this.baseRate * 1.25, 1.8);
        }
        this.spokenCount++;
        return item;
      }
      return null;
    }

    clearQueue() {
      this.pendingQueue = [];
    }
  }

  // ==========================================
  // 4. TTS 与侧链压限引擎 (TTSEngine)
  // ==========================================
  // 压音期间，与引擎写入值相差超过此幅度才视为用户手动调节（容忍播放器自身的取整）
  const VOLUME_TOLERANCE = 0.02;
  const SPEECH_START_TIMEOUT_MS = 5000;
  const STEP_INPUT_WINDOW_MS = 300; // 按键/滚轮后多久内的音量变化视为相对调节

  class TTSEngine {
    constructor() {
      this.isSpeaking = false;          // 从提交发音请求起即为 true，而非等到真正出声
      this.currentUtterance = null;
      this._finishCurrent = null;       // 结束当前朗读并清理其定时器
      this.videoEl = null;
      this.origVol = 1.0;               // 用户设定的真实音量，绝不从压音/淡入淡出的中间值读取
      this.isDucked = false;            // 从开始压低到完全恢复期间为 true
      this._lastWrittenVolume = null;   // 引擎最近一次写入的音量，用于区分用户操作
      this.duckingEnabled = true;
      this.duckingFactor = 0.35;
      this.baseRate = 1.15;
      this.volume = null;              // 朗读音量 (0.0~1.0)，null 为跟随原视频
      this.autoFollowVolume = true;     // 是否自动跟随视频音量
      this.selectedVoice = null;
      this.duckTimer = null;
      this.onStart = null;
      this.onEnd = null;
      this.onVideoVolumeChange = null;
      this._onVolChange = null;

      // 记录方向键/滚轮操作时间，用于识别相对调节
      this._lastStepInputAt = 0;
      if (typeof window !== 'undefined' && window.addEventListener) {
        const markStepInput = () => { this._lastStepInputAt = Date.now(); };
        window.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') markStepInput();
        }, true);
        window.addEventListener('wheel', markStepInput, { capture: true, passive: true });
      }
    }

    getEffectiveVolume() {
      if (this.autoFollowVolume || this.volume === null) {
        if (this.videoEl) return Math.max(0.0, Math.min(1.0, this.origVol));
        return 0.5;
      }
      return Math.max(0.0, Math.min(1.0, this.volume));
    }

    setVideo(videoEl) {
      if (this.videoEl === videoEl) return;

      if (this.videoEl) {
        this.videoEl.removeEventListener('volumechange', this._onVolChange, true);
        this._stopFade();
        if (this.isDucked) {
          this.videoEl.volume = this.origVol;
          this.isDucked = false;
        }
      }

      this.videoEl = videoEl;
      if (videoEl) {
        this.origVol = videoEl.volume;

        // 监听用户在 B 站播放器上的音量调节。压音自身引起的变化则在捕获阶段拦下：
        // 否则播放器会把压低后的音量存为用户偏好，刷新或打开下个视频时就从低音量开始
        this._onVolChange = (event) => {
          if (this._isOwnVolume()) {
            event.stopImmediatePropagation();
          } else {
            this._syncUserVolume();
          }
        };
        videoEl.addEventListener('volumechange', this._onVolChange, true);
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
      let current = this.videoEl.volume;
      if (changedWhileDucked && Date.now() - this._lastStepInputAt < STEP_INPUT_WINDOW_MS) {
        // 方向键/滚轮是在压低后的音量上加减，换算回原音量并写回，让播放器记录正确的值
        const stepped = this.origVol + (current - this._lastWrittenVolume);
        current = Math.round(Math.min(1, Math.max(0, stepped)) * 100) / 100;
        this.videoEl.volume = current;
      }
      this._stopFade();
      this.isDucked = false;
      this.origVol = current;
      if (typeof this.onVideoVolumeChange === 'function') {
        this.onVideoVolumeChange(current);
      }
      return changedWhileDucked;
    }

    /** 当前音量是否为压音/淡入淡出写入的值（而非用户调节） */
    _isOwnVolume() {
      return this.isDucked &&
        Math.abs(this.videoEl.volume - this._lastWrittenVolume) <= VOLUME_TOLERANCE;
    }

    _stopFade() {
      clearInterval(this.duckTimer);
      this.duckTimer = null;
    }

    speak(item) {
      if (!('speechSynthesis' in window)) return;
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      if (this._finishCurrent) {
        this._finishCurrent();
        window.speechSynthesis.cancel();
      }

      const u = new SpeechSynthesisUtterance(item.textToSpeak);
      this.currentUtterance = u;
      this.isSpeaking = true; // 立即占用：云端音色出声前有延迟，期间不能再提交新的朗读
      u.lang = 'zh-CN';
      u.rate = item.rate || this.baseRate;
      u.volume = this.getEffectiveVolume();

      if (!this.selectedVoice) {
        const voices = window.speechSynthesis.getVoices() || [];
        this.selectedVoice = voices.find(v => 
          (v.lang && (v.lang.toLowerCase().includes('zh') || v.lang.toLowerCase().includes('cn'))) ||
          v.name.includes('Chinese') || v.name.includes('Huihui') || v.name.includes('Xiaoxiao') || v.name.includes('Yunxi')
        ) || null;
      }
      if (this.selectedVoice) u.voice = this.selectedVoice;

      let keepAlive = setInterval(() => {
        if (window.speechSynthesis && window.speechSynthesis.speaking) {
          window.speechSynthesis.resume();
        } else {
          clearInterval(keepAlive);
        }
      }, 2500);

      let watchdogTimer = null;

      // 结束本条朗读：恢复原视频音量。每条只执行一次，迟到的事件不会影响后续朗读
      const finish = () => {
        if (this.currentUtterance !== u) return;
        clearInterval(keepAlive);
        clearTimeout(watchdogTimer);
        this.isSpeaking = false;
        this.currentUtterance = null;
        this._finishCurrent = null;
        this.applyDucking(false);
        if (typeof this.onEnd === 'function') {
          this.onEnd();
        }
      };
      this._finishCurrent = finish;

      // 浏览器防假死看门狗：超时仍未出声或未结束则强制复位，并取消残留发音以免堆积
      const armWatchdog = (timeoutMs) => {
        clearTimeout(watchdogTimer);
        watchdogTimer = setTimeout(() => {
          console.warn('[BiliDanmakuTTS] 触发看门狗强制复位');
          finish();
          window.speechSynthesis.cancel();
        }, timeoutMs);
      };
      armWatchdog(SPEECH_START_TIMEOUT_MS);

      // 朗读开始事件：触发原视频音频 Ducking 衰减
      u.onstart = () => {
        if (this.currentUtterance !== u) return;
        // 按字数估算上限，避免长弹幕被误判为假死
        armWatchdog(Math.max(7000, 3000 + (item.textToSpeak.length * 400) / u.rate));
        this.applyDucking(true);
        if (typeof this.onStart === 'function') {
          this.onStart(item.textToSpeak);
        }
      };

      u.onend = finish;

      u.onerror = (err) => {
        if (this.currentUtterance !== u) return; // 主动取消产生的 interrupted 事件
        console.warn('[BiliDanmakuTTS] 朗读发生异常:', err.error || err);
        finish();
      };

      window.speechSynthesis.speak(u);
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }

    applyDucking(duckIn) {
      const video = this.videoEl;
      if (!video) return;

      if (duckIn) {
        if (!this.duckingEnabled) return;
        this._syncUserVolume(); // 采纳尚未派发 volumechange 事件的用户调节
      } else if (!this.isDucked || this._syncUserVolume()) {
        // 未压音，或用户在压音期间已自行设定音量：无需恢复
        return;
      }

      const original = this.origVol;
      // 下限 0.05 用于避免完全听不见原声，但不得高于用户自己设定的音量（如静音）
      const targetVol = duckIn
        ? Math.min(original, Math.max(0.05, original * this.duckingFactor))
        : original;

      this._stopFade();
      const startVol = video.volume;
      this.isDucked = true;
      this._lastWrittenVolume = startVol;

      const duration = duckIn ? 120 : 220;
      const steps = 12;
      let stepCount = 0;

      this.duckTimer = setInterval(() => {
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
      this.duckingEnabled = enabled;
      this.duckingFactor = factor;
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

  // ==========================================
  // 5. 弹幕拉取器 (DanmakuProvider)
  // ==========================================
  /**
   * 从当前页面 URL 提取视频标识。
   * 支持 /video/BV…、/video/av…、/list/…?bvid=…（或 ?oid=）以及番剧 /bangumi/play/ep…、ss…
   * @returns {{ bvid?: string, aid?: string, epId?: string, seasonId?: string }|null}
   */
  function extractVideoId() {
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
  function getVideoKey() {
    const id = extractVideoId();
    return id ? JSON.stringify([id, extractPageIndex()]) : window.location.pathname;
  }

  /**
   * 获取当前分 P 的索引（如 ?p=2）
   */
  function extractPageIndex() {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('p');
    return p ? parseInt(p, 10) : 1;
  }

  /**
   * 通过官方接口获取当前视频的 CID。
   * 不读取 window.cid / __INITIAL_STATE__：站内跳转后可能仍是上一个视频的值
   */
  async function resolveCid(signal) {
    const id = extractVideoId();
    if (!id) return null;

    try {
      if (id.epId || id.seasonId) return await resolveBangumiCid(id, signal);

      const pageIndex = extractPageIndex();
      const query = id.bvid ? `bvid=${encodeURIComponent(id.bvid)}` : `aid=${encodeURIComponent(id.aid)}`;
      const resp = await fetch(`https://api.bilibili.com/x/player/pagelist?${query}`, { signal });
      const json = await resp.json();
      if (json && json.code === 0 && Array.isArray(json.data)) {
        const pageData = json.data.find(item => item.page === pageIndex) || json.data[0];
        return pageData?.cid || null;
      }
    } catch (err) {
      if (!signal?.aborted) console.warn('[BiliDanmakuTTS] 获取 CID 失败:', err);
    }

    return null;
  }

  async function resolveBangumiCid({ epId, seasonId }, signal) {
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

  async function fetchDanmakus(signal) {
    const cid = await resolveCid(signal);
    if (!cid) return [];

    try {
      const res = await fetch(`https://comment.bilibili.com/${cid}.xml`, { signal });
      const xml = await res.text();
      const doc = new DOMParser().parseFromString(xml, 'text/xml');
      const nodes = doc.getElementsByTagName('d');
      const list = [];
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i].getAttribute('p');
        const text = nodes[i].textContent;
        if (p && text) {
          const t = parseFloat(p.split(',')[0]);
          if (!isNaN(t)) list.push({ id: `dm_${i}`, time: t, text: text.trim() });
        }
      }
      return list.sort((a, b) => a.time - b.time);
    } catch (e) {
      if (!signal?.aborted) console.warn('[BiliDanmakuTTS] 解析弹幕 XML 失败:', e);
      return [];
    }
  }

  // ==========================================
  // 6. UI 与主循环驱动
  // ==========================================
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
    filterMode: 'smart',      // 过滤模式 ('smart' | 'high' | 'all')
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

  const settings = getBiliTTSSettings();
  const scheduler = new DanmakuScheduler();
  scheduler.baseRate = settings.speechRate;
  scheduler.minPriority = (settings.filterMode === 'high' || settings.filterMode === 'highlight') ? 25 : (settings.filterMode === 'all') ? 0 : 15;

  const tts = new TTSEngine();
  tts.duckingEnabled = settings.duckingEnabled;
  tts.duckingFactor = settings.duckingFactor;
  tts.baseRate = settings.speechRate;
  tts.autoFollowVolume = settings.volumeAutoFollow;
  tts.volume = settings.volumeAutoFollow ? null : settings.customVolume;

  let isEnabled = settings.enabled;
  let onlyWhenHidden = settings.onlyWhenHidden;
  let pauseBehavior = settings.pauseBehavior;

  // 恢复保存的位置
  let savedPos = null;
  try {
    savedPos = JSON.parse(localStorage.getItem('bili_tts_pill_pos'));
  } catch (e) {}

  const dock = savedPos?.dock || 'right';
  const topPx = savedPos?.topPx || Math.max(120, Math.floor(window.innerHeight * 0.65));

  // 注入 UI
  const container = document.createElement('div');
  container.id = 'bili-tts-container';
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

  const volPct = Math.round((settings.customVolume || 1.0) * 100);
  const duckPct = Math.round((settings.duckingFactor || 0.35) * 100);
  const rateVal = (settings.speechRate || 1.15).toFixed(2);
  const rateSliderVal = Math.round((settings.speechRate || 1.15) * 100);
  const isBasicTab = settings.activeTab !== 'audio';

  container.innerHTML = `
    <div class="bili-tts-pill active${settings.enabled ? '' : ' disabled'}" id="bili-tts-pill" title="点击展开设置，按住可拖动">
      <div class="bili-tts-pill-icon">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
      </div>
      <div class="bili-tts-pulse" id="bili-tts-pulse" style="display: none;"></div>
      <div class="bili-tts-pill-badge" id="bili-tts-badge">就绪</div>
    </div>
    <div class="bili-tts-card hidden" id="bili-tts-card">
      <div class="bili-tts-card-header">
        <div class="bili-tts-card-title">
          <span>息屏听弹幕助手</span>
          <span class="bili-tts-version-badge">v1.0.3</span>
        </div>
        <button class="bili-tts-close-btn" id="bili-tts-close" title="关闭 (点击外部任意处也可关闭)">✕</button>
      </div>

      <div class="bili-tts-tabs">
        <button class="bili-tts-tab-btn ${isBasicTab ? 'active' : ''}" id="bili-tab-btn-basic" data-tab="basic">常用设置</button>
        <button class="bili-tts-tab-btn ${!isBasicTab ? 'active' : ''}" id="bili-tab-btn-audio" data-tab="audio">音频与降噪</button>
      </div>

      <div class="bili-tts-card-body" id="bili-tts-card-body">
        <div class="bili-tts-tab-content" id="bili-tab-content-basic" style="display: ${isBasicTab ? 'flex' : 'none'};">
          <div class="bili-tts-row">
            <span class="bili-tts-label">启用弹幕朗读 (Alt+D)</span>
            <label class="bili-tts-switch"><input type="checkbox" id="bili-tts-enable" ${settings.enabled ? 'checked' : ''}><span class="bili-tts-slider"></span></label>
          </div>
          <div class="bili-tts-row">
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span class="bili-tts-label">仅切Tab/后台时朗读</span>
              <span style="font-size:10px;color:#9499A0;">看视频时静音，切换到其他Tab时朗读</span>
            </div>
            <label class="bili-tts-switch"><input type="checkbox" id="bili-tts-hidden-only" ${settings.onlyWhenHidden ? 'checked' : ''}><span class="bili-tts-slider"></span></label>
          </div>
          <div class="bili-tts-range-wrap">
            <div class="bili-tts-range-header"><span>朗读音量</span><span id="bili-vol-txt">${settings.volumeAutoFollow ? '跟随视频 (100%)' : `${volPct}% (自定义)`}</span></div>
            <input type="range" class="bili-tts-range-input" id="bili-vol-slider" min="0" max="100" value="${settings.volumeAutoFollow ? '100' : volPct}">
            <div class="bili-tts-vol-hint">
              <span id="bili-vol-status">${settings.volumeAutoFollow ? '默认跟随 B 站播放器音量' : `独立设定音量: ${volPct}%`}</span>
              <button class="bili-tts-link-btn" id="bili-vol-reset-btn" style="display: ${settings.volumeAutoFollow ? 'none' : 'inline-block'};">恢复跟随视频</button>
            </div>
          </div>
          <div class="bili-tts-range-wrap">
            <div class="bili-tts-range-header"><span>朗读语速</span><span id="bili-rate-txt">${rateVal}x</span></div>
            <input type="range" class="bili-tts-range-input" id="bili-rate-slider" min="80" max="200" value="${rateSliderVal}">
          </div>
          <div class="bili-tts-range-wrap">
            <span class="bili-tts-label">视频暂停时</span>
            <select class="bili-tts-select" id="bili-pause-select">
              <option value="finish"${settings.pauseBehavior === 'finish' ? ' selected' : ''}>读完当前条即停 (推荐)</option>
              <option value="stop"${settings.pauseBehavior === 'stop' ? ' selected' : ''}>立即掐断朗读</option>
            </select>
          </div>
        </div>

        <div class="bili-tts-tab-content" id="bili-tab-content-audio" style="display: ${!isBasicTab ? 'flex' : 'none'};">
          <div class="bili-tts-row">
            <span class="bili-tts-label">视频音频压限 (Ducking)</span>
            <label class="bili-tts-switch"><input type="checkbox" id="bili-tts-duck" ${settings.duckingEnabled ? 'checked' : ''}><span class="bili-tts-slider"></span></label>
          </div>
          <div class="bili-tts-range-wrap">
            <div class="bili-tts-range-header"><span>原音压低程度</span><span id="bili-duck-txt">压低至 ${duckPct}%</span></div>
            <input type="range" class="bili-tts-range-input" id="bili-duck-slider" min="10" max="80" value="${duckPct}">
          </div>
          <div class="bili-tts-range-wrap">
            <span class="bili-tts-label">过滤模式</span>
            <select class="bili-tts-select" id="bili-mode-select">
              <option value="smart"${settings.filterMode === 'smart' ? ' selected' : ''}>智能模式 (推荐: 梗词加权 + 自动折叠)</option>
              <option value="high"${settings.filterMode === 'high' || settings.filterMode === 'highlight' ? ' selected' : ''}>仅高能弹幕 (强力降噪)</option>
              <option value="all"${settings.filterMode === 'all' ? ' selected' : ''}>全部朗读 (全量接收)</option>
            </select>
          </div>
        </div>
      </div>

      <div class="bili-tts-card-footer">
        <div class="bili-tts-stats-bar">
          <div><div class="bili-tts-stat-num" id="bili-stat-total">0</div><div class="bili-tts-stat-lbl">已抓取</div></div>
          <div><div class="bili-tts-stat-num" id="bili-stat-spoken" style="color: #10B981;">0</div><div class="bili-tts-stat-lbl">已朗读</div></div>
          <div><div class="bili-tts-stat-num" id="bili-stat-filtered" style="color: #9499A0;">0</div><div class="bili-tts-stat-lbl">已过滤</div></div>
        </div>
        <div class="bili-tts-btn-group">
          <button class="bili-tts-btn bili-tts-btn-pip" id="bili-pip-btn">开启 / 退出 画中画小窗</button>
          <button class="bili-tts-btn" id="bili-test-btn">试听高能弹幕与原音压限效果</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(container);

  const toast = document.createElement('div');
  toast.id = 'bili-tts-toast';
  toast.innerHTML = `
    <span style="color:#38BDF8;display:inline-flex;align-items:center;">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
    </span>
    <span id="bili-toast-txt"></span>
  `;
  document.body.appendChild(toast);

  // 绑定事件与拖拽逻辑
  const pill = document.getElementById('bili-tts-pill');
  const card = document.getElementById('bili-tts-card');

  let isCardExpanded = false;

  function closeCard() {
    if (!isCardExpanded) return;
    isCardExpanded = false;
    card.classList.add('hidden');
    resetIdle();
  }

  function adjustCardPosition() {
    if (!card || !container) return;
    const containerRect = container.getBoundingClientRect();
    const winH = window.innerHeight;
    const spaceAbove = containerRect.top - 16;
    const spaceBelow = winH - containerRect.bottom - 16;
    const popUp = spaceAbove >= 320 || spaceAbove >= spaceBelow;
    container.setAttribute('data-v-align', popUp ? 'up' : 'down');
    const maxAvailable = popUp ? spaceAbove : spaceBelow;
    card.style.maxHeight = `${Math.max(260, Math.min(520, Math.floor(maxAvailable)))}px`;
  }

  function openCard() {
    isCardExpanded = true;
    card.classList.remove('hidden');
    adjustCardPosition();
  }

  function toggleCard() {
    if (isCardExpanded) {
      closeCard();
    } else {
      openCard();
    }
  }

  // 拖动与自动贴边吸附
  let isPointerDown = false;
  let hasDragged = false;
  let startX = 0, startY = 0, startLeft = 0, startTop = 0;
  let idleTimer = null;

  const resetIdle = () => {
    clearTimeout(idleTimer);
    pill.classList.remove('idle');
    if (!isCardExpanded) {
      idleTimer = setTimeout(() => pill.classList.add('idle'), 3500);
    }
  };

  pill.addEventListener('mouseenter', () => { clearTimeout(idleTimer); pill.classList.remove('idle'); });
  pill.addEventListener('mouseleave', resetIdle);

  const onDown = (cx, cy) => {
    isPointerDown = true;
    hasDragged = false;
    startX = cx;
    startY = cy;
    const r = container.getBoundingClientRect();
    startLeft = r.left;
    startTop = r.top;
    container.classList.remove('snapping');
    clearTimeout(idleTimer);
    pill.classList.remove('idle');
  };

  const onMove = (cx, cy) => {
    if (!isPointerDown) return;
    const dx = cx - startX;
    const dy = cy - startY;
    if (!hasDragged && Math.hypot(dx, dy) > 5) {
      hasDragged = true;
      container.classList.add('dragging');
    }
    if (hasDragged) {
      const w = window.innerWidth, h = window.innerHeight;
      const r = container.getBoundingClientRect();
      const nLeft = Math.max(6, Math.min(w - r.width - 6, startLeft + dx));
      const nTop = Math.max(50, Math.min(h - r.height - 20, startTop + dy));
      container.style.left = `${nLeft}px`;
      container.style.right = 'auto';
      container.style.top = `${nTop}px`;
      container.style.bottom = 'auto';
    }
  };

  const onUp = () => {
    if (!isPointerDown) return;
    isPointerDown = false;
    if (hasDragged) {
      container.classList.remove('dragging');
      container.classList.add('snapping');
      const r = container.getBoundingClientRect();
      const isLeft = (r.left + r.width / 2) < (window.innerWidth / 2);
      const finalDock = isLeft ? 'left' : 'right';
      const finalTop = Math.max(60, Math.min(window.innerHeight - 80, r.top));

      container.setAttribute('data-dock', finalDock);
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
        localStorage.setItem('bili_tts_pill_pos', JSON.stringify({ dock: finalDock, topPx: finalTop }));
      } catch (e) {}

      setTimeout(() => container.classList.remove('snapping'), 300);
      resetIdle();
    } else {
      toggleCard();
    }
  };

  pill.addEventListener('mousedown', (e) => { if (e.button === 0) onDown(e.clientX, e.clientY); });
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', onUp);
  pill.addEventListener('touchstart', (e) => { if (e.touches.length === 1) onDown(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  window.addEventListener('touchmove', (e) => { if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  window.addEventListener('touchend', onUp);
  resetIdle();

  // 外部点击自动关闭卡片
  document.addEventListener('pointerdown', (e) => {
    if (!isCardExpanded) return;
    if (container && !container.contains(e.target)) {
      closeCard();
    }
  });

  const closeBtn = document.getElementById('bili-tts-close');
  if (closeBtn) {
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      closeCard();
    };
  }

  // 标签页切换
  const tabBtns = card.querySelectorAll('.bili-tts-tab-btn');
  tabBtns.forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const targetTab = btn.getAttribute('data-tab');
      updateBiliTTSSettings({ activeTab: targetTab });
      tabBtns.forEach(b => b.classList.toggle('active', b === btn));
      const basicContent = document.getElementById('bili-tab-content-basic');
      const audioContent = document.getElementById('bili-tab-content-audio');
      if (basicContent && audioContent) {
        basicContent.style.display = targetTab === 'basic' ? 'flex' : 'none';
        audioContent.style.display = targetTab === 'audio' ? 'flex' : 'none';
      }
      adjustCardPosition();
    };
  });

  function updateBadge() {
    const badge = document.getElementById('bili-tts-badge');
    if (!badge) return;
    badge.classList.remove('muted', 'active-bg');
    if (!isEnabled) {
      badge.textContent = '已暂停';
      badge.classList.add('muted');
    } else if (onlyWhenHidden) {
      if (document.hidden) {
        badge.textContent = '后台朗读中';
        badge.classList.add('active-bg');
      } else {
        badge.textContent = '前台静音(切Tab读)';
        badge.classList.add('muted');
      }
    } else {
      badge.textContent = '全时朗读';
      badge.classList.add('active-bg');
    }
  }
  updateBadge();

  document.getElementById('bili-tts-enable').onchange = (e) => {
    isEnabled = e.target.checked;
    updateBiliTTSSettings({ enabled: isEnabled });
    pill.classList.toggle('disabled', !isEnabled);
    if (!isEnabled) tts.stop();
    updateBadge();
  };

  const hiddenOnlyEl = document.getElementById('bili-tts-hidden-only');
  if (hiddenOnlyEl) {
    hiddenOnlyEl.onchange = (e) => {
      onlyWhenHidden = e.target.checked;
      updateBiliTTSSettings({ onlyWhenHidden: onlyWhenHidden });
      if (onlyWhenHidden && !document.hidden) {
        tts.stop();
        toast.classList.remove('visible');
      }
      updateBadge();
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && onlyWhenHidden) {
      tts.stop();
      toast.classList.remove('visible');
    }
    updateBadge();
  });

  document.getElementById('bili-tts-duck').onchange = (e) => {
    tts.setDucking(e.target.checked, tts.duckingFactor);
    updateBiliTTSSettings({ duckingEnabled: e.target.checked });
  };
  document.getElementById('bili-duck-slider').oninput = (e) => {
    const factor = e.target.value / 100;
    tts.setDucking(tts.duckingEnabled, factor);
    updateBiliTTSSettings({ duckingFactor: factor });
    document.getElementById('bili-duck-txt').textContent = `压低至 ${e.target.value}%`;
  };

  const volSlider = document.getElementById('bili-vol-slider');
  const volTxt = document.getElementById('bili-vol-txt');
  const volStatus = document.getElementById('bili-vol-status');
  const volResetBtn = document.getElementById('bili-vol-reset-btn');

  function syncVideoVolume(volRatio) {
    if (tts.autoFollowVolume) {
      const pct = Math.round(volRatio * 100);
      if (volSlider) volSlider.value = pct;
      if (volTxt) volTxt.textContent = `跟随视频 (${pct}%)`;
      if (volStatus) volStatus.textContent = `跟随 B 站播放器音量 (${pct}%)`;
      if (volResetBtn) volResetBtn.style.display = 'none';
    }
  }

  tts.onVideoVolumeChange = (vol) => {
    syncVideoVolume(vol);
  };

  if (volSlider) {
    volSlider.oninput = (e) => {
      const pct = parseInt(e.target.value, 10);
      tts.autoFollowVolume = false;
      tts.volume = pct / 100;
      volTxt.textContent = `${pct}% (自定义)`;
      volStatus.textContent = `独立设定音量: ${pct}%`;
      volResetBtn.style.display = 'inline-block';
      updateBiliTTSSettings({ volumeAutoFollow: false, customVolume: tts.volume });
    };
  }

  if (volResetBtn) {
    volResetBtn.onclick = (e) => {
      e.stopPropagation();
      tts.autoFollowVolume = true;
      tts.volume = null;
      volResetBtn.style.display = 'none';
      if (activeVideo) syncVideoVolume(activeVideo.volume);
      updateBiliTTSSettings({ volumeAutoFollow: true });
    };
  }
  document.getElementById('bili-rate-slider').oninput = (e) => {
    const r = (e.target.value / 100).toFixed(2);
    const numR = parseFloat(r);
    tts.baseRate = numR;
    scheduler.baseRate = numR;
    updateBiliTTSSettings({ speechRate: numR });
    document.getElementById('bili-rate-txt').textContent = `${r}x`;
  };
  document.getElementById('bili-mode-select').onchange = (e) => {
    scheduler.minPriority = (e.target.value === 'high' || e.target.value === 'highlight') ? 25 : (e.target.value === 'all') ? 0 : 15;
    updateBiliTTSSettings({ filterMode: e.target.value });
  };
  const togglePiP = async () => {
    if (!activeVideo) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await activeVideo.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('[BiliDanmakuTTS] 画中画切换异常:', e);
    }
  };
  const pipPillBtn = document.getElementById('bili-tts-pip-btn');
  const pipCardBtn = document.getElementById('bili-pip-btn');
  if (pipPillBtn) pipPillBtn.onclick = (e) => { e.stopPropagation(); togglePiP(); };
  if (pipCardBtn) pipCardBtn.onclick = (e) => { e.stopPropagation(); togglePiP(); };

  document.getElementById('bili-test-btn').onclick = () => {
    tts.speak({ textToSpeak: '试听成功！当前所有设置已自动记忆保存，无论切换标签页还是打开新视频均会保持。' });
  };

  tts.onStart = (txt) => {
    document.getElementById('bili-toast-txt').textContent = `正在朗读: ${txt}`;
    toast.classList.add('visible');
    document.getElementById('bili-tts-pulse').style.display = 'block';
  };
  tts.onEnd = () => {
    toast.classList.remove('visible');
    document.getElementById('bili-tts-pulse').style.display = 'none';
  };

  window.addEventListener('keydown', (e) => {
    if (e.altKey && (e.key === 'd' || e.key === 'D')) {
      document.getElementById('bili-tts-enable').click();
    }
  });

  const pauseSelect = document.getElementById('bili-pause-select');
  if (pauseSelect) {
    pauseSelect.value = pauseBehavior;
    pauseSelect.onchange = (e) => {
      pauseBehavior = e.target.value;
      updateBiliTTSSettings({ pauseBehavior: pauseBehavior });
    };
  }

  // 视频连接与主时钟
  let activeVideo = null;
  function handleTick() {
    if (!isEnabled || !activeVideo || activeVideo.paused) return;
    if (onlyWhenHidden && !document.hidden) return; // 看视频前台页面时静音

    const item = scheduler.tick(activeVideo.currentTime, tts.isSpeaking);
    if (item) tts.speak(item);

    document.getElementById('bili-stat-spoken').textContent = scheduler.spokenCount;
    document.getElementById('bili-stat-filtered').textContent = scheduler.filteredCount;
  }

  let currentVideoKey = null;
  let connection = null; // 当前视频连接的 AbortController，切换视频时统一解绑监听与请求
  let tickTimer = null;

  function connect() {
    // 断开上一个视频：解绑监听、取消未完成的请求、清空旧弹幕
    if (connection) connection.abort();
    connection = new AbortController();
    currentVideoKey = getVideoKey();
    clearInterval(tickTimer);
    tts.stop();
    scheduler.load([]);
    activeVideo = null;
    attachVideo(connection.signal);
  }

  function attachVideo(signal) {
    if (signal.aborted) return;
    const v = document.querySelector('video');
    if (!v) {
      setTimeout(() => attachVideo(signal), 600);
      return;
    }
    activeVideo = v;
    tts.setVideo(v);

    // 初始化音量同步或恢复自定义音量
    const curSettings = getBiliTTSSettings();
    if (!curSettings.volumeAutoFollow && typeof curSettings.customVolume === 'number') {
      tts.autoFollowVolume = false;
      tts.volume = curSettings.customVolume;
      const pct = Math.round(curSettings.customVolume * 100);
      if (volSlider) volSlider.value = pct;
      if (volTxt) volTxt.textContent = `${pct}% (自定义)`;
      if (volStatus) volStatus.textContent = `独立设定音量: ${pct}%`;
      if (volResetBtn) volResetBtn.style.display = 'inline-block';
    } else {
      tts.autoFollowVolume = true;
      syncVideoVolume(v.volume);
    }

    // 监听视频暂停事件：清空待读队列，杜绝暂停期间连续读下去
    v.addEventListener('pause', () => {
      scheduler.clearQueue();
      if (pauseBehavior === 'stop') {
        tts.stop();
        toast.classList.remove('visible');
        document.getElementById('bili-tts-pulse').style.display = 'none';
      }
    }, { signal });

    // 监听视频恢复播放事件：对齐最新秒数，零陈旧积攒
    v.addEventListener('play', () => {
      scheduler.onSeek(v.currentTime);
    }, { signal });

    // 监听视频拖动进度 Seeking / Seeked
    v.addEventListener('seeking', () => {
      scheduler.clearQueue();
      tts.stop();
      toast.classList.remove('visible');
      document.getElementById('bili-tts-pulse').style.display = 'none';
    }, { signal });

    v.addEventListener('seeked', () => scheduler.onSeek(v.currentTime), { signal });

    // 播放器在同一节点上换源时进度会归零，需重新对齐
    v.addEventListener('loadedmetadata', () => scheduler.onSeek(v.currentTime), { signal });

    // 用户手势解锁 Web Speech API 音频权限
    const unlockAudio = () => {
      if (window.speechSynthesis) window.speechSynthesis.resume();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('click', unlockAudio, { once: true, signal });
    window.addEventListener('keydown', unlockAudio, { once: true, signal });

    fetchDanmakus(signal).then(list => {
      if (signal.aborted) return; // 等待期间已切换到其他视频
      scheduler.load(list);
      scheduler.onSeek(v.currentTime);
      document.getElementById('bili-stat-total').textContent = list.length;
    });

    tickTimer = setInterval(handleTick, 120);
    v.addEventListener('timeupdate', handleTick, { signal });

    updateBadge();
  }

  // 监听 URL 变化（分 P 或单页切视频）
  setInterval(() => {
    const videoReplaced = activeVideo && !activeVideo.isConnected && document.querySelector('video');
    if (getVideoKey() !== currentVideoKey || videoReplaced) {
      connect();
    }
  }, 1500);

  connect();
})();
