const test = require('node:test');
const assert = require('node:assert/strict');
const { SLANG_MAP, normalizeDanmaku } = require('../core/slang-dict.js');

const clean = (text) => normalizeDanmaku(text).cleanText;

test('普通词语不会被误替换', () => {
  for (const text of ['NBA', 'NBA总决赛', 'SPEED', 'red', 'OPEN', '草莓', '草原真美', '下饭菜', '第666天', '999元']) {
    assert.equal(clean(text), text);
  }
});

test('梗词作为独立单词或整条出现时正常替换', () => {
  assert.equal(clean('awsl'), '啊我死了');
  assert.equal(clean('nb啊'), '牛逼啊');
  assert.equal(clean('bushi吧'), '不是吧');
  assert.equal(clean('真的泰裤辣'), '真的太酷啦');
  assert.equal(clean('前方高能'), '前方高能预警');
  assert.equal(clean('前方高能！！'), '前方高能预警！');
});

test('词库中的每个词条都能生效', () => {
  for (const [slang, spoken] of Object.entries(SLANG_MAP)) {
    assert.equal(clean(slang), spoken, slang);
  }
});

test('刷屏类弹幕归一到同一个词', () => {
  for (const text of ['哈哈', '哈哈哈哈哈哈', '233', '233333']) assert.equal(clean(text), '哈哈');
  assert.equal(clean('？？？'), '问号');
  assert.equal(clean('草草草'), '草');
});

test('水弹幕被过滤', () => {
  for (const text of ['。。。', '12345', 'a', '打卡', '', null]) {
    assert.equal(normalizeDanmaku(text).isJunk, true, String(text));
  }
});
