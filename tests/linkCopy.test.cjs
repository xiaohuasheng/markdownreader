const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const ts = require('typescript')
const cache = new Map()
function load(file) {
  if (cache.has(file)) return cache.get(file)
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText
  const loaded = { exports: {} }
  new Function('module', 'exports', 'require', compiled)(loaded, loaded.exports, name => name.startsWith('.') ? load(path.resolve(path.dirname(file), name + '.ts')) : require(name))
  cache.set(file, loaded.exports)
  return loaded.exports
}
const { getLinkCopyItems } = load(path.join(__dirname, '../src/main/linkCopy.ts'))

test('链接地址保留相对路径与编码，完整路径解析中文空格并去掉章节', () => {
  const href = '资料/commit%20细分诊断.md#测试章节'
  const items = getLinkCopyItems('/tmp/评审包/说明.md', href, 'commit细分诊断')
  assert.equal(items[0].value, href)
  assert.equal(items[1].value, '/tmp/评审包/资料/commit 细分诊断.md')
  assert.equal(items[2].value, '[commit细分诊断](资料/commit%20细分诊断.md#测试章节)')
})
test('网页链接不提供完整文件路径', () => {
  const items = getLinkCopyItems('/tmp/说明.md', 'https://example.com/a?x=1#章节', '网页')
  assert.equal(items[0].value, 'https://example.com/a?x=1#章节')
  assert.equal(items[1].value, null)
})
test('Markdown 链接转义文字和路径中的特殊字符', () => {
  const items = getLinkCopyItems('/tmp/说明.md', '报告(终稿).md', '报告 [终稿] *说明*')
  const MarkdownIt = require('markdown-it')
  const html = new MarkdownIt().render(items[2].value)
  assert.match(html, />报告 \[终稿\] \*说明\*<\/a>/)
  assert.match(html, /href="%E6%8A%A5%E5%91%8A\(%E7%BB%88%E7%A8%BF\).md"/)
})
test('缺失文件仍可复制路径，支持其他附件、file URL 和本页章节', () => {
  assert.equal(getLinkCopyItems('/tmp/说明.md', '资料/不存在.pdf', '附件')[1].value, '/tmp/资料/不存在.pdf')
  assert.equal(getLinkCopyItems('/tmp/说明.md', 'file:///tmp/报告.md#标题', '文档')[1].value, '/tmp/报告.md')
  assert.equal(getLinkCopyItems('/tmp/说明.md', '#标题', '标题')[1].value, '/tmp/说明.md')
  assert.equal(getLinkCopyItems('', '相对路径.md', '新文件')[1].value, null)
})
