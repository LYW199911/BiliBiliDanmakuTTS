const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { buildUserscript, OUTPUT } = require('../scripts/build-userscript.js');
const manifest = require('../manifest.json');

test('油猴脚本与扩展源码一致（不一致请运行 node scripts/build-userscript.js）', () => {
  const committed = fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n/g, '\n');
  assert.ok(committed === buildUserscript(), '油猴脚本已过期');
});

test('生成结果语法正确，且元信息取自 manifest', () => {
  const script = buildUserscript();
  new vm.Script(script);
  assert.match(script, new RegExp(`@version +${manifest.version.replace(/\./g, '\\.')}\\n`));
  assert.equal(script.match(/@match /g).length, manifest.content_scripts[0].matches.length);
  assert.doesNotMatch(script, /module\.exports/);
});
