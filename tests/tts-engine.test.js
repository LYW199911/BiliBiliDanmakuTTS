const test = require('node:test');
const assert = require('node:assert/strict');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 与浏览器一致：volumechange 在写入之后异步派发
class FakeVideo extends EventTarget {
  constructor(volume) { super(); this._volume = volume; }
  get volume() { return this._volume; }
  set volume(value) {
    if (value === this._volume) return;
    this._volume = value;
    setTimeout(() => this.dispatchEvent(new Event('volumechange')), 0);
  }
}

class FakeSynth {
  constructor() { this.queue = []; this.startDelay = 10; this.duration = 200; this.maxQueued = 0; }
  getVoices() { return []; }
  resume() {}
  get speaking() { return this.queue.length > 0; }
  speak(u) {
    this.queue.push(u);
    this.maxQueued = Math.max(this.maxQueued, this.queue.length);
    if (this.queue.length === 1) this._run();
  }
  async _run() {
    const u = this.queue[0];
    await sleep(this.startDelay);
    if (this.queue[0] !== u) return;
    u.onstart();
    await sleep(this.duration);
    if (this.queue[0] !== u) return;
    this.queue.shift();
    u.onend();
    if (this.queue.length) this._run();
  }
  cancel() {
    const [active] = this.queue.splice(0);
    if (active) setTimeout(() => active.onerror({ error: 'interrupted' }), 0);
  }
}

global.window = global;
const windowEvents = new EventTarget();
global.addEventListener = windowEvents.addEventListener.bind(windowEvents);
global.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
console.log = () => {};
const { TTSEngine } = require('../core/tts-engine.js');

function setup(volume, synthOptions) {
  global.speechSynthesis = Object.assign(new FakeSynth(), synthOptions);
  const video = new FakeVideo(volume);
  const engine = new TTSEngine();
  engine.setVideoElement(video);
  return { engine, video };
}

test('连续朗读后音量完整恢复，不会越压越低', async () => {
  const { engine, video } = setup(1);
  for (let i = 0; i < 6; i++) {
    await engine.speak({ textToSpeak: `弹幕${i}` });
    await sleep(100); // 淡出 220ms 尚未完成就开始下一条
  }
  assert.equal(engine.originalVideoVolume, 1);
  await sleep(400);
  assert.equal(video.volume, 1);
});

test('朗读时按比例压低原声', async () => {
  const { engine, video } = setup(0.8);
  const done = engine.speak({ textToSpeak: '弹幕' });
  await sleep(190);
  assert.ok(Math.abs(video.volume - 0.28) < 1e-9, String(video.volume));
  await done;
});

test('视频静音时保持静音', async () => {
  const { engine, video } = setup(0);
  await engine.speak({ textToSpeak: '弹幕' });
  await sleep(300);
  assert.equal(video.volume, 0);
});

test('朗读途中关闭压音会恢复原音量', async () => {
  const { engine, video } = setup(0.8, { duration: 700 });
  const done = engine.speak({ textToSpeak: '弹幕' });
  await sleep(200);
  engine.setDucking(false, 0.35);
  await sleep(350);
  assert.equal(engine.isSpeaking, true);
  assert.equal(video.volume, 0.8);
  await done;
});

test('朗读途中用户调节的音量会被保留', async () => {
  const { engine, video } = setup(1);
  const done = engine.speak({ textToSpeak: '弹幕' });
  await sleep(180);
  video.volume = 0.6;
  await done;
  await sleep(300);
  assert.equal(video.volume, 0.6);
  assert.equal(engine.originalVideoVolume, 0.6);
});

test('播放器看不到压音产生的音量变化，但能看到用户调节', async () => {
  const { engine, video } = setup(1);
  const seen = [];
  video.addEventListener('volumechange', () => seen.push(video.volume));
  await engine.speak({ textToSpeak: '弹幕' });
  await sleep(300);
  assert.deepEqual(seen.filter((v) => v !== 1), []);
  const second = engine.speak({ textToSpeak: '弹幕' });
  await sleep(180);
  video.volume = 0.6;
  await second;
  assert.deepEqual(seen.filter((v) => v !== 1), [0.6]);
});

test('朗读途中用方向键调节时，在原音量上加减', async () => {
  const { engine, video } = setup(1);
  const done = engine.speak({ textToSpeak: '弹幕' });
  await sleep(180);
  windowEvents.dispatchEvent(Object.assign(new Event('keydown'), { key: 'ArrowDown' }));
  video.volume -= 0.1; // 播放器在压低后的音量上减 10%
  await done;
  await sleep(300);
  assert.equal(video.volume, 0.9);
  assert.equal(engine.originalVideoVolume, 0.9);
});

test('音色延迟加载完成后会通知界面，且只包含中文音色', () => {
  const { engine } = setup(1);
  const updates = [];
  engine.onVoicesChange = (voices) => updates.push(voices.map((v) => v.name));
  assert.deepEqual(engine.availableVoices, []);
  speechSynthesis.getVoices = () => [{ name: 'Huihui', lang: 'zh-CN' }, { name: 'David', lang: 'en-US' }];
  speechSynthesis.onvoiceschanged();
  assert.deepEqual(updates, [['Huihui']]);
});

test('出声前即视为占用，不会堆积发音', async () => {
  const { engine } = setup(1, { startDelay: 400 });
  const timer = setInterval(() => {
    if (!engine.isSpeaking) engine.speak({ textToSpeak: '弹幕' });
  }, 50);
  await sleep(1500);
  clearInterval(timer);
  assert.equal(speechSynthesis.maxQueued, 1);
  engine.stop();
});

test('被新朗读取代时，旧朗读迟到的事件不影响新朗读', async () => {
  const { engine } = setup(1);
  const first = engine.speak({ textToSpeak: '旧' });
  await sleep(50);
  const second = engine.speak({ textToSpeak: '新' });
  await first;
  await sleep(50);
  assert.equal(engine.isSpeaking, true);
  assert.equal(engine.currentUtterance.text, '新');
  await second;
  assert.equal(engine.isSpeaking, false);
});

test('stop 立即释放占用并恢复音量', async () => {
  const { engine, video } = setup(1);
  const done = engine.speak({ textToSpeak: '弹幕' });
  await sleep(180);
  engine.stop();
  assert.equal(engine.isSpeaking, false);
  await done;
  await sleep(400);
  assert.equal(video.volume, 1);
});
