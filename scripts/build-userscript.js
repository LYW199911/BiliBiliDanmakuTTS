/**
 * 从扩展源码生成单文件油猴脚本 bilibili-danmaku-tts.user.js。
 * 源文件列表、版本号与匹配规则均取自 manifest.json，两个版本始终一致。
 *
 * 用法：node scripts/build-userscript.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUTPUT = path.join(ROOT, 'bilibili-danmaku-tts.user.js');

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n').trim();

// 源码末尾供 Node 测试使用的导出，单文件脚本中不需要
const stripExports = (code) => code.replace(/\nif \(typeof module !== 'undefined' && module\.exports\) \{\n[^}]*\}[^}]*\}$/, '');

const toTemplateLiteral = (text) => '`' + text.replace(/[\\`]|\$\{/g, '\\$&') + '`';

function buildUserscript() {
  const manifest = JSON.parse(read('manifest.json'));
  const [{ matches, js, css }] = manifest.content_scripts;

  const header = [
    '// ==UserScript==',
    '// @name         BiliDanmakuTTS - B站息屏听弹幕助手 (单文件免安装版)',
    '// @namespace    https://github.com/lin/bili-danmaku-tts',
    `// @version      ${manifest.version}`,
    `// @description  ${manifest.description}`,
    '// @author       Yuwei Lin',
    ...matches.map((match) => `// @match        ${match.replace(/^\*:/, 'https:')}`),
    '// @grant        none',
    '// @run-at       document-idle',
    '// ==/UserScript=='
  ].join('\n');

  const sources = js.map((file) => `// ===== ${file} =====\n\n${stripExports(read(file))}`);

  return `${header}

// 本文件由 scripts/build-userscript.js 自动生成，请勿直接修改；请改 core/、ui/、content.js 后重新生成。

(function () {
'use strict';

const BILI_TTS_VERSION = '${manifest.version}';

const styleEl = document.createElement('style');
styleEl.textContent = ${toTemplateLiteral(css.map(read).join('\n\n'))};
document.head.appendChild(styleEl);

${sources.join('\n\n')}

})();
`;
}

if (require.main === module) {
  fs.writeFileSync(OUTPUT, buildUserscript());
  console.log(`已生成 ${path.relative(process.cwd(), OUTPUT)}`);
}

module.exports = { buildUserscript, OUTPUT };
