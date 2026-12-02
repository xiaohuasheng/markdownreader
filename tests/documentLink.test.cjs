const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const ts = require('typescript')
const source = fs.readFileSync(path.join(__dirname, '../src/main/documentLink.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText
const loaded = { exports: {} }
new Function('module', 'exports', 'require', compiled)(loaded, loaded.exports, require)
const { resolveDocumentLink } = loaded.exports
const base = '/tmp/评审包/00-评审说明.md'

test('相对链接以文档目录解析，支持中文空格与编码', () => {
  assert.deepEqual(resolveDocumentLink(base, '资料/报告%20A.md#测试章节'), { path: '/tmp/评审包/资料/报告 A.md', anchor: '测试章节' })
  assert.equal(resolveDocumentLink(base, '../其他.markdown').path, '/tmp/其他.markdown')
  assert.equal(resolveDocumentLink(base, '报告%2520.md').path, '/tmp/评审包/报告%20.md')
})
test('支持绝对路径、file 链接和本页章节', () => {
  assert.equal(resolveDocumentLink(base, 'file:///tmp/报告.md#标题').path, '/tmp/报告.md')
  assert.equal(resolveDocumentLink(base, '/tmp/报告.md').path, '/tmp/报告.md')
  assert.deepEqual(resolveDocumentLink(base, '#测试章节'), { path: base, anchor: '测试章节' })
})
test('拒绝远程协议、网络文件地址、无效编码和不可阅读的文件', () => {
  for (const href of ['https://example.com/a.md', '//host/a.md', 'file://host/a.md', 'javascript:alert(1)', 'data:text/html,a', './test.app', './file%00.md', '%ZZ.md']) {
    assert.throws(() => resolveDocumentLink(base, href), href)
  }
})
