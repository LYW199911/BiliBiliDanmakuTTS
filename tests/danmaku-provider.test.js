const test = require('node:test');
const assert = require('node:assert/strict');
const { DanmakuProvider } = require('../core/danmaku-provider.js');

global.window = {};
const provider = new DanmakuProvider();

function visit(url) {
  window.location = new URL(url, 'https://www.bilibili.com');
}

function mockApi(body) {
  const requests = [];
  global.fetch = async (url) => {
    requests.push(url);
    return { json: async () => body };
  };
  return requests;
}

test('识别各类页面的视频标识', () => {
  const cases = {
    '/video/BV1xx411c7mD/?p=2': { bvid: 'BV1xx411c7mD' },
    '/video/av170001': { aid: '170001' },
    '/list/watchlater?bvid=BV1xx411c7mD': { bvid: 'BV1xx411c7mD' },
    '/list/ml123?oid=170001': { aid: '170001' },
    '/bangumi/play/ep330798': { epId: '330798' },
    // 海外访问会跳转到带语言前缀的地址
    '/zh-Hans/video/BV1xx411c7mD/': { bvid: 'BV1xx411c7mD' },
    '/zh-Hans/bangumi/play/ep330798': { epId: '330798' },
    '/bangumi/play/ss33802': { seasonId: '33802' },
    '/list/watchlater': null
  };
  for (const [url, expected] of Object.entries(cases)) {
    visit(url);
    assert.deepEqual(provider.extractVideoId(), expected, url);
  }
});

test('无关参数变化不改变视频键，切换分 P 会改变', () => {
  const key = (url) => { visit(url); return provider.getVideoKey(); };
  const base = key('/video/BV1xx411c7mD/?vd_source=abc');
  assert.equal(key('/video/BV1xx411c7mD?t=30'), base);
  assert.equal(key('/video/BV1xx411c7mD?p=1'), base);
  assert.notEqual(key('/video/BV1xx411c7mD?p=2'), base);
});

test('按分 P 获取 CID，且不使用页面上可能过期的 cid', async () => {
  visit('/video/BV1xx411c7mD?p=2');
  window.cid = 999;
  const requests = mockApi({ code: 0, data: [{ page: 1, cid: 1 }, { page: 2, cid: 2 }] });
  assert.equal(await provider.resolveCid(), 2);
  assert.match(requests[0], /pagelist\?bvid=BV1xx411c7mD$/);
});

test('番剧按 ep 获取 CID，含花絮等附加分集', async () => {
  mockApi({
    code: 0,
    result: { episodes: [{ id: 1, cid: 11 }, { id: 2, cid: 22 }], section: [{ episodes: [{ id: 3, cid: 33 }] }] }
  });
  visit('/bangumi/play/ep2');
  assert.equal(await provider.resolveCid(), 22);
  visit('/bangumi/play/ep3');
  assert.equal(await provider.resolveCid(), 33);
  visit('/bangumi/play/ss100'); // 多集时无法确定当前集
  assert.equal(await provider.resolveCid(), null);
});
