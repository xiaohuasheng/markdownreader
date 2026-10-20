const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const MarkdownIt = require('markdown-it')
const ts = require('typescript')
const source = fs.readFileSync(path.join(__dirname, '../src/renderer/tableLayout.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const loaded = { exports: {} }
new Function('module', 'exports', compiled)(loaded, loaded.exports)
const md = new MarkdownIt().use(loaded.exports.tableLayout)

test('中文短列保留完整文字，长说明限制首选宽度', () => {
  const html = md.render('|编号|通过率|测试重点|\n|---|---|---|\n|R58|不支持|' + '这是一段较长的测试说明。'.repeat(20) + '|')
  assert.match(html, /class="markdown-table-scroll"/)
  assert.match(html, /min-width:3em;width:3em/)
  assert.match(html, /min-width:10em;width:28em/)
  assert.match(html, /不支持/)
})

test('统计后续行，保留富文本、对齐和表格之间的独立宽度', () => {
  const html = md.render('|状态|说明|\n|---:|---|\n|好|**加粗** [链接](https://example.com)|\n|暂不支持|说明|\n\n|A|B|\n|---|---|\n|1|2|')
  assert.match(html, /min-width:4em;width:4em/)
  assert.match(html, /text-align:right;min-width:4em/)
  assert.match(html, /<strong>加粗<\/strong>/)
  assert.match(html, /href="https:\/\/example.com"/)
  assert.equal((html.match(/class="markdown-table-scroll"/g) || []).length, 2)
  assert.match(html, /min-width:2em;width:2em/)
})
