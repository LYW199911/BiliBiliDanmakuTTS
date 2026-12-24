const test = require('node:test');
const assert = require('node:assert/strict');
global.normalizeDanmaku = require('../core/slang-dict.js').normalizeDanmaku;
const { DanmakuScheduler } = require('../core/scheduler.js');

function create(list, options) {
  const scheduler = new DanmakuScheduler(options);
  scheduler.publicLoad(list.map(([time, text], i) => ({ id: `d${i}`, time, text })));
  return scheduler;
}

function drain(scheduler, from, to) {
  const spoken = [];
  for (let t = from; t <= to; t += 0.1) {
    const item = scheduler.tick(t, false);
    if (item) spoken.push(item.textToSpeak);
  }
  return spoken;
}

test('实时弹幕只读一遍', () => {
  const scheduler = create([]);
  scheduler.tick(10, false);
  scheduler.addRealtimeDanmaku({ id: 'r', time: 10, text: '这个镜头真好看' });
  assert.deepEqual(drain(scheduler, 10.1, 13), ['这个镜头真好看']);
});

test('游标之后仍有积压时，实时弹幕交给 tick，同样只读一遍', () => {
  const scheduler = create([[9.8, '前面积压的弹幕'], [30, '后面的弹幕内容']]);
  scheduler.addRealtimeDanmaku({ id: 'r', time: 10, text: '这个镜头真好看' });
  assert.deepEqual(drain(scheduler, 10, 13).sort(), ['前面积压的弹幕', '这个镜头真好看'].sort());
});

test('插入实时弹幕后列表仍有序，拖动进度定位正确', () => {
  const scheduler = create(Array.from({ length: 100 }, (_, i) => [i * 10, `弹幕内容编号${i}`]));
  for (let i = 0; i < 150; i++) {
    scheduler.addRealtimeDanmaku({ id: `r${i}`, time: 5 + i * 0.01, text: `实时弹幕内容${i}` });
  }
  scheduler.onSeek(500);
  assert.equal(scheduler.danmakuList[scheduler.currentIndex].time, 500);
});

test('与已有弹幕重复的实时弹幕被忽略', () => {
  const scheduler = create([[10, '这个镜头真好看']]);
  scheduler.addRealtimeDanmaku({ id: 'r', time: 10.3, text: '这个镜头真好看' });
  assert.equal(scheduler.danmakuList.length, 1);
});

test('哈哈哈刷屏会聚合播报', () => {
  const scheduler = create(Array.from({ length: 20 }, (_, i) => [1, '哈'.repeat(3 + (i % 5))]));
  assert.equal(scheduler.tick(1, false).textToSpeak, '弹幕全都在哈哈');
});

test('弹幕密集时提速，但不会低于用户设定的语速', () => {
  const list = [[1, '第一条弹幕内容'], [1, '第二条弹幕内容'], [1, '第三条弹幕内容']];
  assert.equal(create(list, { baseSpeechRate: 1.15 }).tick(1, false).rate, 1.35);
  assert.equal(create(list, { baseSpeechRate: 1.8 }).tick(1, false).rate, 1.8);
});

test('全部朗读模式不丢弃长弹幕，智能模式丢弃', () => {
  const long = '这是一条超过二十五个字的长弹幕用来测试全部朗读模式下是否真的会被朗读出来';
  assert.equal(create([[1, long]], { minPriorityToSpeak: 0 }).tick(1, false).textToSpeak, long);
  assert.equal(create([[1, long]]).tick(1, false), null);
});
