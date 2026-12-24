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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TTSEngine };
}
