// NODE_PATH=<含 playwright 的 node_modules 路径> node tests/browser/mathRendering.cjs [文档路径]
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const { buildSync } = require('esbuild')

const bundle = buildSync({
  entryPoints: [path.join(__dirname, '../../src/renderer/markdown.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'MarkdownRender'
}).outputFiles[0].text

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    await page.addScriptTag({ content: bundle })
    const render = (source) => page.evaluate((markdown) => {
      const root = document.createElement('article')
      root.innerHTML = MarkdownRender.renderMarkdown(markdown, '/tmp')
      return {
        displays: root.querySelectorAll('.katex-display').length,
        formulas: root.querySelectorAll('.katex').length,
        errors: root.querySelectorAll('.katex-error').length,
        matrices: Array.from(root.querySelectorAll('mtable'), (matrix) =>
          Array.from(matrix.querySelectorAll('mtr'), (row) => row.querySelectorAll('mtd').length)),
        includesCode: root.querySelector('pre code')?.textContent.includes('<center>'),
        ordinaryHtmlIsText: root.textContent.includes('<center>普通文本</center>')
      }
    }, source)

    const matrix = String.raw`<center>$ \begin{array}{cc} a &amp; b \\ c &amp; d \end{array} $</center>`
    const result = await render(matrix)
    assert.equal(result.displays, 1)
    assert.equal(result.errors, 0)
    assert.deepEqual(result.matrices, [[2, 2]])

    const existing = await render(['行内 $x_1$。', '$$', 'x^2', '$$', '', '```', matrix, '```',
      '', '<center>普通文本</center>'].join('\n'))
    assert.equal(existing.displays, 1)
    assert.equal(existing.formulas, 2)
    assert.equal(existing.includesCode, true)
    assert.equal(existing.ordinaryHtmlIsText, true)

    if (process.argv[2]) {
      const document = await render(fs.readFileSync(process.argv[2], 'utf8'))
      assert.equal(document.displays, 2)
      assert.equal(document.errors, 0)
      assert.deepEqual(document.matrices, [[1, 1, 1, 1], [3, 3, 3]])
    }
    console.log('居中公式、旧公式、代码块与普通 HTML 行为验证通过')
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
