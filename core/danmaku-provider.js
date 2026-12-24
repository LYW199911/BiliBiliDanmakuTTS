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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DanmakuProvider };
}
