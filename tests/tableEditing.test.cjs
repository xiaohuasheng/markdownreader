const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const ts = require('typescript')
const source = fs.readFileSync(path.join(__dirname, '../src/renderer/tableEditing.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('module', 'exports', compiled)(loaded, loaded.exports)
const { readEditableTable, writeTableCells } = loaded.exports

test('编辑单元格保留其他单元格、列对齐、换行及文档正文', () => {
  const source = '前文\r\n\r\n|标题|证据|\r\n|---|---:|\r\n| **原因** | `A\\|B` |\r\n\r\n后文\n'
  const table = readEditableTable(source, [2, 4], 2)
  assert.deepEqual(table.rows[1].cells.map(cell => cell.trim()), ['**原因**', '`A\\|B`'])
  assert.equal(writeTableCells(table, [['标题', '证据'], ['**原因**', '`A\\|B`']]), source)
  assert.equal(writeTableCells(table, [['标题', '证据'], ['新的\n原因 | 补充', '`A\\|B`']]),
    source.replace('**原因**', '新的 原因 \\| 补充'))
})

test('编辑空缺单元格时补足列，不丢弃原本超出的列', () => {
  const source = 'A | B\n--- | ---\n第一行\n| 第二行 | 内容 | 原始尾列 |\n'
  const table = readEditableTable(source, [0, 2, 3], 2)
  const result = writeTableCells(table, [['A', 'B'], ['第一行', '补充'], ['修改', '内容']])
  assert.equal(result, 'A | B\n--- | ---\n|第一行| 补充 |\n| 修改 | 内容 | 原始尾列 |\n')
})
