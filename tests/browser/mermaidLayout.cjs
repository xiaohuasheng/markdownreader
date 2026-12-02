// 执行：NODE_PATH=<含 playwright 的 node_modules 路径> node tests/browser/mermaidLayout.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const ts = require('typescript')
const root = path.join(__dirname, '../..')
const compiled = ts.transpileModule(fs.readFileSync(path.join(root, 'src/renderer/mermaidLayout.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS }
}).outputText

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1800, height: 1700 } })
    await page.setContent('<article class="markdown-body"><div class="mermaid"></div></article>')
    await page.addStyleTag({ content: fs.readFileSync(path.join(root, 'src/renderer/styles.css'), 'utf8') })
    await page.addScriptTag({ path: path.join(root, 'node_modules/mermaid/dist/mermaid.min.js') })
    const sources = [
      fs.readFileSync(path.join(root, 'tests/fixtures/wide-sequence-note.mmd'), 'utf8'),
      'sequenceDiagram\nparticipant A\nparticipant B\nNote over A,B: 这是用于测试边缘显示的一段长注释，文字与背景都应完整可见。\nNote over A: 第一行<br/>第二行注释',
      'flowchart LR\nA[正常流程图] --> B[保留布局]'
    ]
    for (const [index, source] of sources.entries()) {
      const result = await page.evaluate(async ({ compiled, source }) => {
        const loaded = { exports: {} }
        new Function('module', 'exports', compiled)(loaded, loaded.exports)
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' })
        const diagram = document.querySelector('.mermaid')
        diagram.removeAttribute('data-processed')
        diagram.textContent = source
        await mermaid.run({ nodes: [diagram] })
        const svg = diagram.querySelector('svg')
        const before = svg.textContent
        const fits = () => [...svg.querySelectorAll('g[data-et="note"]')].every(g => {
          const rect = g.querySelector('rect.note').getBBox()
          return [...g.querySelectorAll('text.noteText')].every(t => {
            const b = t.getBBox()
            return b.x >= rect.x - 0.01 && b.x + b.width <= rect.x + rect.width + 0.01
          })
        })
        const beforeFits = fits()
        loaded.exports.fitSequenceNotes(svg)
        const afterFits = fits()
        const once = svg.outerHTML
        loaded.exports.fitSequenceNotes(svg)
        const stable = once === svg.outerHTML
        // 查看器使用 SVG 的副本，确认序列化后仍保留完整注释框。
        const clone = svg.cloneNode(true)
        clone.style.maxWidth = 'none'
        diagram.append(clone)
        const cloneFits = [...clone.querySelectorAll('g[data-et="note"]')].every(g => {
          const r = g.querySelector('rect.note').getBBox()
          return [...g.querySelectorAll('text.noteText')].every(t => {
            const b = t.getBBox()
            return b.x >= r.x - 0.01 && b.x + b.width <= r.x + r.width + 0.01
          })
        })
        clone.remove()
        return { beforeFits, afterFits, cloneFits, stable, sameText: before === svg.textContent }
      }, { compiled, source })
      if (index === 0) assert.equal(result.beforeFits, false, '长注释样例应能复现原问题')
      assert.equal(result.afterFits, true, '所有注释文字应位于背景内')
      assert.equal(result.cloneFits, true, '查看器副本应保留修复')
      assert.equal(result.sameText, true, '不能修改文字或插入换行')
      assert.equal(result.stable, true, '重复调用不应继续扩大背景')
      console.log(`场景 ${index + 1} 通过`, result)
      if (index === 0) await page.screenshot({ path: path.join(root, 'release/sequence-note-fixed.png'), fullPage: true })
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
